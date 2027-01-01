import {
  type QueryClient,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { ApiError } from "@/shared/api/api-error";
import { api } from "@/shared/api/session";
import {
  type ClientListSearch,
  type ClientSort,
  type ClientStatusFilter,
  uniqueClients,
} from "./domain/client-list";
import type { Client, ClientChanges, NewClient } from "./domain/client-schema";

const listsKey = ["clients", "list"] as const;
const detailKey = (id: string) => ["clients", "detail", id] as const;

export const useClientList = (search: ClientListSearch) => {
  const queryClient = useQueryClient();
  const status: ClientStatusFilter = search.status ?? "active";
  const sort: ClientSort = search.sort ?? "name";
  const { q } = search;
  const queryKey = [...listsKey, { status, q, sort }] as const;
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.GET("/api/v1/clients", {
        params: { query: { status, q, sort, cursor: pageParam ?? undefined } },
        signal,
      });
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => uniqueClients(pages.flatMap((page) => page.data)),
    staleTime: 30_000,
    // Offline, a read would otherwise wait on the skeleton and never offer Retry.
    networkMode: "always",
    placeholderData: keepPreviousData,
  });

  // Only a later page has a cursor, so starting again can't loop.
  const cursorRefused =
    query.isFetchNextPageError &&
    query.error instanceof ApiError &&
    query.error.code === "INVALID_CURSOR";

  useEffect(() => {
    if (cursorRefused) void queryClient.resetQueries({ queryKey, exact: true });
  });

  return {
    clients: query.data,
    error: cursorRefused ? null : query.error,
    isPending: query.isPending,
    isPlaceholderData: query.isPlaceholderData,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError && !cursorRefused,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
  };
};

export const useClient = (id: string) =>
  useQuery({
    queryKey: detailKey(id),
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/clients/{id}", {
        params: { path: { id } },
        signal,
      });
      return data;
    },
    // As for the list: offline, the page must offer Retry.
    networkMode: "always",
  });

/** A 422 means "missing" only where the id is the whole input: not for a failed save. */
export const isClientMissing = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "VALIDATION_FAILED");

const keep = (queryClient: QueryClient, client: Client) => {
  queryClient.setQueryData(detailKey(client.id), client);
  // Not awaited: the change is done, whether or not the lists have loaded again.
  void queryClient.invalidateQueries({ queryKey: listsKey });
};

export const useCreateClient = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      body,
      idempotencyKey,
    }: {
      readonly body: NewClient;
      readonly idempotencyKey: string;
    }) => {
      const { data } = await api.POST("/api/v1/clients", {
        body,
        headers: { "Idempotency-Key": idempotencyKey },
      });
      keep(queryClient, data);
      return data;
    },
  });
};

const useClientChange = <Input>(id: string, send: (input: Input) => Promise<{ data: Client }>) => {
  const queryClient = useQueryClient();
  return useMutation({
    // One at a time: each answer is the whole client, so an older one would undo a newer change.
    scope: { id: `client-${id}` },
    mutationFn: async (input: Input) => {
      const { data } = await send(input);
      await queryClient.cancelQueries({ queryKey: detailKey(id), exact: true });
      keep(queryClient, data);
      return data;
    },
  });
};

export const useUpdateClient = (id: string) =>
  useClientChange(id, (body: ClientChanges) =>
    api.PATCH("/api/v1/clients/{id}", { params: { path: { id } }, body }),
  );

export const useArchiveClient = (id: string) =>
  useClientChange<void>(id, () =>
    api.POST("/api/v1/clients/{id}/archive", { params: { path: { id } } }),
  );

export const useRestoreClient = (id: string) =>
  useClientChange<void>(id, () =>
    api.POST("/api/v1/clients/{id}/restore", { params: { path: { id } } }),
  );
