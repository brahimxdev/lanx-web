import { act, renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { API_URL, server } from "../../../../../test/server";
import { api, queryClient, session, useSession } from "..";
import { answerRefresh, createFakeLock, problem, tokensFor } from "./support";

const ME = "/api/v1/me";
const { withLock } = createFakeLock();

beforeEach(() => {
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => withLock(task) },
  });
});

it("keeps the token out of storage, the URL, the console and the state", async () => {
  const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
    vi.spyOn(console, method),
  );
  const urls: string[] = [];
  server.use(
    http.get(API_URL + ME, ({ request }) => {
      urls.push(request.url);
      return request.headers.get("Authorization") === "Bearer secret-2"
        ? HttpResponse.json({ id: "user-1" })
        : problem(401, "EXPIRED_TOKEN");
    }),
  );
  answerRefresh(
    () => HttpResponse.json(tokensFor("user-1", "secret-1")),
    () => HttpResponse.json(tokensFor("user-1", "secret-2")),
  );

  await session.load();
  await api.GET(ME);

  expect(session.accessToken()).toBe("secret-2");
  expect(urls).toEqual([API_URL + ME, API_URL + ME]);
  expect(localStorage).toHaveLength(0);
  expect(sessionStorage).toHaveLength(0);
  expect(document.cookie).toBe("");
  expect(window.location.href).not.toContain("secret");
  expect(JSON.stringify(session.getState())).not.toContain("secret");
  for (const spy of consoleSpies) {
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  }
});

it("empties the app's query cache and updates useSession on sign-out", async () => {
  session.start(tokensFor("user-1", "token-1"));
  queryClient.setQueryData(["clients"], ["old"]);
  const { result } = renderHook(useSession);
  expect(result.current.status).toBe("signed-in");
  answerRefresh(() => problem(401, "INVALID_TOKEN"));

  await act(() => session.refresh());

  expect(result.current).toEqual({ status: "signed-out" });
  expect(queryClient.getQueryData(["clients"])).toBeUndefined();
});
