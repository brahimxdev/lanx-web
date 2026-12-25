import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { API_URL, server } from "../../../../../test/server";
import { NetworkError } from "../../api-error";
import { createApiClient } from "../../client";
import { createSession } from "../session";
import { createSessionMiddleware } from "../session-middleware";
import { answerRefresh, createFakeLock, problem, tokensFor } from "./support";

const ME = "/api/v1/me";
let channel: BroadcastChannel;

afterEach(() => channel.close());

const setup = () => {
  channel = new BroadcastChannel("session-middleware-spec");
  const session = createSession({
    baseUrl: API_URL,
    clearCache: () => undefined,
    withLock: createFakeLock().withLock,
    channel,
  });
  session.start(tokensFor("user-1", "old"));
  const api = createApiClient({
    baseUrl: API_URL,
    middleware: [createSessionMiddleware(session)],
  });
  return { api, session };
};

const acceptOnly = (token: string, code = "EXPIRED_TOKEN") => {
  const seen: (string | null)[] = [];
  server.use(
    http.get(API_URL + ME, ({ request }) => {
      const header = request.headers.get("Authorization");
      seen.push(header);
      return header === `Bearer ${token}`
        ? HttpResponse.json({ id: "user-1" })
        : problem(401, code);
    }),
  );
  return seen;
};

const refreshTo = (userId: string, token: string) =>
  answerRefresh(() => HttpResponse.json(tokensFor(userId, token)));

describe("createSessionMiddleware", () => {
  it("adds the token", async () => {
    const seen = acceptOnly("old");

    await setup().api.GET(ME);

    expect(seen).toEqual(["Bearer old"]);
  });

  it("refreshes once for five requests that fail together (row 2)", async () => {
    const seen = acceptOnly("new");
    const refreshes = refreshTo("user-1", "new");
    const { api } = setup();

    const results = await Promise.all(Array.from({ length: 5 }, () => api.GET(ME)));

    expect(results.map(({ data }) => data)).toEqual(Array(5).fill({ id: "user-1" }));
    expect(refreshes).toHaveLength(1);
    expect(seen).toHaveLength(10);
  });

  it("doesn't refresh again for a 401 that arrives after the refresh", async () => {
    let calls = 0;
    server.use(
      http.get(API_URL + ME, async ({ request }) => {
        calls += 1;
        const slow = calls === 2;
        if (request.headers.get("Authorization") === "Bearer new") {
          return HttpResponse.json({ id: "user-1" });
        }
        if (slow) await delay(100);
        return problem(401, "EXPIRED_TOKEN");
      }),
    );
    const refreshes = refreshTo("user-1", "new");
    const { api } = setup();

    await Promise.all([api.GET(ME), api.GET(ME)]);

    expect(refreshes).toHaveLength(1);
  });

  it("returns a second 401 as an error, without a loop (row 3)", async () => {
    const seen = acceptOnly("never", "INVALID_TOKEN");
    const refreshes = refreshTo("user-1", "new");

    await expect(setup().api.GET(ME)).rejects.toMatchObject({
      status: 401,
      code: "INVALID_TOKEN",
    });

    expect(seen).toEqual(["Bearer old", "Bearer new"]);
    expect(refreshes).toHaveLength(1);
  });

  it("sends the same body and headers again", async () => {
    const bodies: unknown[] = [];
    const keys: (string | null)[] = [];
    server.use(
      http.patch(API_URL + ME, async ({ request }) => {
        bodies.push(await request.json());
        keys.push(request.headers.get("Idempotency-Key"));
        return request.headers.get("Authorization") === "Bearer new"
          ? HttpResponse.json({ id: "user-1" })
          : problem(401, "EXPIRED_TOKEN");
      }),
    );
    refreshTo("user-1", "new");

    await setup().api.PATCH(ME, {
      body: { firstName: "Ada" },
      headers: { "Idempotency-Key": "key-1" },
    });

    expect(bodies).toEqual([{ firstName: "Ada" }, { firstName: "Ada" }]);
    expect(keys).toEqual(["key-1", "key-1"]);
  });

  it("leaves other 401s alone", async () => {
    acceptOnly("never", "INVALID_CREDENTIALS");
    const refreshes = refreshTo("user-1", "new");

    await expect(setup().api.GET(ME)).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    expect(refreshes).toHaveLength(0);
  });

  it("signs out when the refresh gets a 401", async () => {
    acceptOnly("never");
    answerRefresh(() => problem(401, "INVALID_TOKEN"));
    const { api, session } = setup();

    await expect(api.GET(ME)).rejects.toMatchObject({ status: 401, code: "EXPIRED_TOKEN" });

    expect(session.getState()).toEqual({ status: "signed-out" });
  });

  it("fails with the refresh's error when the API is down, still signed in (row 4)", async () => {
    acceptOnly("never");
    answerRefresh(() => HttpResponse.error());
    const { api, session } = setup();

    await expect(api.GET(ME)).rejects.toBeInstanceOf(NetworkError);

    expect(session.getState().status).toBe("signed-in");
  });

  it("doesn't repeat a request as another user (row 7)", async () => {
    const seen = acceptOnly("new");
    refreshTo("user-2", "new");

    await expect(setup().api.GET(ME)).rejects.toMatchObject({ status: 401 });

    expect(seen).toEqual(["Bearer old"]);
  });

  it("throws a NetworkError when the retry can't connect", async () => {
    server.use(
      http.get(API_URL + ME, ({ request }) =>
        request.headers.get("Authorization") === "Bearer new"
          ? HttpResponse.error()
          : problem(401, "EXPIRED_TOKEN"),
      ),
    );
    refreshTo("user-1", "new");

    await expect(setup().api.GET(ME)).rejects.toBeInstanceOf(NetworkError);
  });
});
