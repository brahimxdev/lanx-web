import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, NetworkError } from "../api-error";
import { createQueryClient, retryDelay, shouldRetry } from "../query-client";

const apiError = (status: number, retryAfterSeconds: number | null = null) =>
  new ApiError({
    status,
    code: "TEST",
    message: "Test",
    requestId: null,
    retryAfterSeconds,
    fieldErrors: [],
    problems: [],
  });

describe("shouldRetry", () => {
  it.each([
    ["a network error", new NetworkError(null), true],
    ["429", apiError(429), true],
    ["503", apiError(503), true],
    ["404", apiError(404), false],
    ["500", apiError(500), false],
    ["a wait of a minute", apiError(429, 60), true],
    ["a longer wait", apiError(429, 61), false],
    ["a bug in our code", new TypeError("x"), false],
  ])("for %s", (_, error, expected) => {
    expect(shouldRetry(0, error)).toBe(expected);
  });

  it("stops after two retries", () => {
    expect(shouldRetry(1, apiError(503))).toBe(true);
    expect(shouldRetry(2, apiError(503))).toBe(false);
  });
});

describe("retryDelay", () => {
  it("waits for Retry-After", () => {
    expect(retryDelay(0, apiError(429, 7))).toBe(7000);
  });

  it("backs off without one", () => {
    expect([0, 1].map((count) => retryDelay(count, apiError(503)))).toEqual([1000, 2000]);
  });
});

describe("createQueryClient", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("does not ask again before Retry-After has passed", async () => {
    const queryFn = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(apiError(429, 7))
      .mockResolvedValue("ok");
    const query = createQueryClient().fetchQuery({
      queryKey: ["test"],
      queryFn,
      retry: shouldRetry,
    });

    await vi.advanceTimersByTimeAsync(6999);
    expect(queryFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);

    await expect(query).resolves.toBe("ok");
    expect(queryFn).toHaveBeenCalledTimes(2);
  });

  it("never retries a mutation", async () => {
    const client = createQueryClient();
    const mutationFn = vi.fn<() => Promise<void>>().mockRejectedValue(apiError(503, 1));
    const result = client
      .getMutationCache()
      .build(client, client.defaultMutationOptions({ mutationFn }))
      .execute(undefined)
      .catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(60_000);

    expect(await result).toBeInstanceOf(ApiError);
    expect(mutationFn).toHaveBeenCalledTimes(1);
  });
});

it("sends a mutation at once while offline, so it can fail", async () => {
  onlineManager.setOnline(false);
  const send = vi.fn<() => Promise<void>>().mockRejectedValue(new NetworkError(null));
  const client = createQueryClient();
  const sent = client.getMutationCache().build(client, { mutationFn: send }).execute(undefined);

  await expect(sent).rejects.toBeInstanceOf(NetworkError);
  expect(send).toHaveBeenCalledOnce();
  onlineManager.setOnline(true);
});
