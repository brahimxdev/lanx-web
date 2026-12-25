import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { API_URL, server } from "../../../../../test/server";
import { NetworkError } from "../../api-error";
import { createApiClient } from "../../client";
import { requestTokens, shareInFlight, withRefreshLock } from "../refresh";
import { answerRefresh, createFakeLock, problem, REFRESH, tokensFor } from "./support";

const client = createApiClient({ baseUrl: API_URL });

afterEach(() => vi.unstubAllGlobals());

describe("requestTokens", () => {
  it("never overlaps two tabs, and the second sends the first one's cookie (row 1)", async () => {
    let cookie = 1;
    let active = 0;
    let maxActive = 0;
    const spent: number[] = [];
    server.use(
      http.post(REFRESH, async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        spent.push(cookie);
        await delay(10);
        cookie += 1;
        active -= 1;
        return HttpResponse.json(tokensFor("user-1", `token-${cookie}`));
      }),
    );
    const lock = createFakeLock();

    await Promise.all([requestTokens(client, lock.withLock), requestTokens(client, lock.withLock)]);

    expect(spent).toEqual([1, 2]);
    expect(maxActive).toBe(1);
    expect(lock.stats).toEqual({ taken: 2, maxHolders: 1 });
  });

  it("sends the cookie and CSRF header, and outlives the page (row 5)", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const requests = answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));

    await requestTokens(client, createFakeLock().withLock);

    expect(requests[0]?.headers.get("X-Requested-With")).toBe("lanx");
    expect(fetchSpy.mock.calls[0]?.[0]).toMatchObject({
      credentials: "include",
      keepalive: true,
    });
    fetchSpy.mockRestore();
  });

  it("gives null for a 401 and throws anything else", async () => {
    const { withLock } = createFakeLock();
    answerRefresh(
      () => problem(401, "INVALID_TOKEN"),
      () => problem(503, "SERVICE_UNAVAILABLE"),
      () => HttpResponse.error(),
    );

    await expect(requestTokens(client, withLock)).resolves.toBeNull();
    await expect(requestTokens(client, withLock)).rejects.toMatchObject({ status: 503 });
    await expect(requestTokens(client, withLock)).rejects.toBeInstanceOf(NetworkError);
  });
});

describe("withRefreshLock", () => {
  it("runs the task inside the lanx-refresh lock", async () => {
    const request = vi.fn<(name: string, task: () => Promise<unknown>) => Promise<unknown>>(
      (_name, task) => task(),
    );
    vi.stubGlobal("navigator", { locks: { request } });

    await expect(withRefreshLock(() => Promise.resolve("done"))).resolves.toBe("done");
    expect(request).toHaveBeenCalledWith("lanx-refresh", expect.any(Function));
  });
});

describe("shareInFlight", () => {
  it("runs once for callers that overlap, and again afterwards", async () => {
    const task = vi.fn<() => Promise<void>>(() => Promise.resolve());
    const shared = shareInFlight(task);

    await Promise.all([shared(), shared()]);
    expect(task).toHaveBeenCalledTimes(1);

    await shared();
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("runs again after a failure", async () => {
    const task = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce("up");
    const shared = shareInFlight(task);

    await expect(shared()).rejects.toThrow("down");
    await expect(shared()).resolves.toBe("up");
  });
});
