import { http, HttpResponse } from "msw";
import { renderHook, waitFor } from "@testing-library/react";
import { StrictMode, useEffect } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL, server } from "../../../../../test/server";
import { NetworkError } from "../../api-error";
import { createSession } from "../session";
import { answerRefresh, createFakeLock, problem, SIGN_OUT, tokensFor } from "./support";

const channels: BroadcastChannel[] = [];
const openChannel = () => {
  const channel = new BroadcastChannel("session-spec");
  channels.push(channel);
  return channel;
};

afterEach(() => {
  for (const channel of channels.splice(0)) channel.close();
});

const setup = (lock = createFakeLock()) => {
  const clearCache = vi.fn<() => void>();
  const session = createSession({
    baseUrl: API_URL,
    clearCache,
    withLock: lock.withLock,
    channel: openChannel(),
  });
  return { session, clearCache, lock };
};

const ok = (userId: string, token: string) => () => HttpResponse.json(tokensFor(userId, token));

describe("load", () => {
  it("signs in with the refresh cookie, under the lock", async () => {
    answerRefresh(ok("user-1", "token-1"));
    const { session, lock } = setup();
    expect(session.getState()).toEqual({ status: "loading" });

    await session.load();

    expect(session.getState()).toMatchObject({ status: "signed-in", user: { id: "user-1" } });
    expect(session.accessToken()).toBe("token-1");
    expect(lock.stats.taken).toBe(1);
  });

  it("makes one request when strict mode runs the effect twice", async () => {
    const requests = answerRefresh(ok("user-1", "token-1"));
    const { session } = setup();

    renderHook(() => useEffect(() => void session.load(), []), { wrapper: StrictMode });

    await waitFor(() => expect(session.getState().status).toBe("signed-in"));
    expect(requests).toHaveLength(1);
  });

  it("is signed out when there is no valid cookie", async () => {
    answerRefresh(() => problem(401, "UNAUTHORIZED"));
    const { session } = setup();

    await session.load();

    expect(session.getState()).toEqual({ status: "signed-out" });
  });

  it.each([
    ["a network error", () => HttpResponse.error()],
    ["a 503", () => problem(503, "SERVICE_UNAVAILABLE")],
  ])("is unavailable after %s, and can be retried (row 4)", async (_name, failure) => {
    answerRefresh(failure, ok("user-1", "token-1"));
    const { session, clearCache } = setup();

    await session.load();
    expect(session.getState()).toEqual({ status: "unavailable" });
    expect(clearCache).not.toHaveBeenCalled();

    const retry = session.load();
    expect(session.getState()).toEqual({ status: "loading" });
    await retry;
    expect(session.getState().status).toBe("signed-in");
  });
});

describe("refresh", () => {
  it("signs out and clears the cache on a 401", async () => {
    answerRefresh(() => problem(401, "INVALID_TOKEN"));
    const { session, clearCache } = setup();
    session.start(tokensFor("user-1", "token-1"));

    await session.refresh();

    expect(session.getState()).toEqual({ status: "signed-out" });
    expect(session.accessToken()).toBeNull();
    expect(clearCache).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["a network error", () => HttpResponse.error()],
    ["a 503", () => problem(503, "SERVICE_UNAVAILABLE")],
  ])("stays signed in after %s (row 4)", async (_name, failure) => {
    answerRefresh(failure);
    const { session, clearCache } = setup();
    session.start(tokensFor("user-1", "token-1"));

    await expect(session.refresh()).rejects.toBeInstanceOf(Error);

    expect(session.getState().status).toBe("signed-in");
    expect(clearCache).not.toHaveBeenCalled();
  });

  it("clears the cache before showing another user (row 7)", async () => {
    answerRefresh(ok("user-2", "token-2"));
    const { session, clearCache } = setup();
    session.start(tokensFor("user-1", "token-1"));
    const shownAtClear: unknown[] = [];
    clearCache.mockImplementation(() => shownAtClear.push(session.getState()));

    await session.refresh();

    expect(shownAtClear).toMatchObject([{ user: { id: "user-1" } }]);
    expect(session.getState()).toMatchObject({ user: { id: "user-2" } });
  });

  it("keeps the cache for the same user", async () => {
    answerRefresh(ok("user-1", "token-2"));
    const { session, clearCache } = setup();
    session.start(tokensFor("user-1", "token-1"));

    await session.refresh();

    expect(session.accessToken()).toBe("token-2");
    expect(clearCache).not.toHaveBeenCalled();
  });

  it("ignores an answer older than a sign-in", async () => {
    answerRefresh(() => problem(401, "UNAUTHORIZED"));
    const { session } = setup();

    const loading = session.load();
    session.start(tokensFor("user-1", "token-1"));
    await loading;

    expect(session.getState().status).toBe("signed-in");
  });
});

describe("signOut", () => {
  it("signs out this tab and the others (row 6)", async () => {
    server.use(http.post(SIGN_OUT, () => new HttpResponse(null, { status: 204 })));
    const lock = createFakeLock();
    const [first, second] = [setup(lock), setup(lock)];
    first.session.start(tokensFor("user-1", "token-1"));
    second.session.start(tokensFor("user-1", "token-2"));
    const messages: unknown[] = [];
    openChannel().addEventListener("message", ({ data }) => messages.push(data));

    await first.session.signOut();

    expect(first.session.getState()).toEqual({ status: "signed-out" });
    expect(first.clearCache).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(second.session.getState()).toEqual({ status: "signed-out" }));
    expect(second.session.accessToken()).toBeNull();
    expect(second.clearCache).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(messages).toEqual(["signed-out"]));
  });

  it("waits for a refresh in progress", async () => {
    const order: string[] = [];
    answerRefresh(() => {
      order.push("refresh");
      return HttpResponse.json(tokensFor("user-1", "token-2"));
    });
    server.use(
      http.post(SIGN_OUT, () => {
        order.push("sign-out");
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { session, lock } = setup();
    session.start(tokensFor("user-1", "token-1"));

    await Promise.all([session.refresh(), session.signOut()]);

    expect(order).toEqual(["refresh", "sign-out"]);
    expect(lock.stats.maxHolders).toBe(1);
    expect(session.getState()).toEqual({ status: "signed-out" });
  });

  it("stays signed in when the API can't be reached, as the cookie still works", async () => {
    server.use(http.post(SIGN_OUT, () => HttpResponse.error()));
    const { session } = setup();
    session.start(tokensFor("user-1", "token-1"));

    await expect(session.signOut()).rejects.toBeInstanceOf(NetworkError);

    expect(session.getState().status).toBe("signed-in");
  });
});
