import { QueryClient } from "@tanstack/react-query";
import { ApiError, NetworkError } from "./api-error";

const MAX_RETRIES = 2;
const MAX_WAIT_SECONDS = 60;
const RETRYABLE_STATUSES: readonly number[] = [429, 503];

export const shouldRetry = (failureCount: number, error: Error): boolean => {
  if (failureCount >= MAX_RETRIES) return false;
  if (error instanceof NetworkError) return true;
  return (
    error instanceof ApiError &&
    RETRYABLE_STATUSES.includes(error.status) &&
    (error.retryAfterSeconds ?? 0) <= MAX_WAIT_SECONDS
  );
};

export const retryDelay = (failureCount: number, error: Error): number =>
  error instanceof ApiError && error.retryAfterSeconds !== null
    ? error.retryAfterSeconds * 1000
    : 1000 * 2 ** failureCount;

export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, retryDelay },
      // Offline, a mutation would otherwise wait and be sent later.
      mutations: { retry: false, networkMode: "always" },
    },
  });
