import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "@/shared/api/api-error";

interface PagedQuery {
  readonly isFetchNextPageError: boolean;
  readonly error: Error | null;
}

/** Starts the list again when its cursor is refused, and says whether it was. */
export const useRefusedCursor = (
  { isFetchNextPageError, error }: PagedQuery,
  queryKey: QueryKey,
): boolean => {
  const queryClient = useQueryClient();
  // Only a later page has a cursor, so starting again can't loop.
  const isRefused =
    isFetchNextPageError && error instanceof ApiError && error.code === "INVALID_CURSOR";

  useEffect(() => {
    if (isRefused) void queryClient.resetQueries({ queryKey, exact: true });
  });

  return isRefused;
};
