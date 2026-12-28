import { ApiError } from "../api-error";
import type { ApiClient } from "../client";
import type { paths } from "../schema";

export type TokenResponse =
  paths["/api/v1/auth/refresh"]["post"]["responses"][200]["content"]["application/json"];

export type WithLock = <T>(task: () => Promise<T>) => Promise<T>;

export const withRefreshLock: WithLock = async (task) =>
  await navigator.locks.request("lanx-refresh", task);

const REFRESHABLE_CODES: readonly string[] = ["EXPIRED_TOKEN", "INVALID_TOKEN"];

export const isTokenRefused = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 401 && REFRESHABLE_CODES.includes(error.code);

export const shareInFlight = <T>(task: () => Promise<T>): (() => Promise<T>) => {
  let inFlight: Promise<T> | null = null;
  return () => {
    inFlight ??= task().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
};

/** Resolves to null when the API rejects the refresh cookie. */
export const requestTokens = (
  client: ApiClient,
  withLock: WithLock,
): Promise<TokenResponse | null> =>
  withLock(async () => {
    try {
      const { data } = await client.POST("/api/v1/auth/refresh", {
        credentials: "include",
        headers: { "X-Requested-With": "lanx" },
        keepalive: true,
      });
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  });
