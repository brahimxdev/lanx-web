import {
  type QueryClient,
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-error";
import { api } from "@/shared/api/session";
import { uniqueById } from "@/shared/list/unique-by-id";
import { useRefusedCursor } from "@/shared/list/use-refused-cursor";
import type { NewProposal, Proposal, ProposalChanges } from "./domain/proposal";
import {
  type ProposalListSearch,
  type ProposalSort,
  uniqueProposals,
} from "./domain/proposal-list";

const listsKey = ["proposals", "list"] as const;
const detailKey = (id: string) => ["proposals", "detail", id] as const;
const activityKey = (id: string) => ["proposals", "activity", id] as const;

export const useProposalList = (search: ProposalListSearch) => {
  const sort: ProposalSort = search.sort ?? "-createdAt";
  const { status, clientId, q } = search;
  const queryKey = [...listsKey, { status, clientId, q, sort }] as const;
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.GET("/api/v1/proposals", {
        params: { query: { status, clientId, q, sort, cursor: pageParam ?? undefined } },
        signal,
      });
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => uniqueProposals(pages.flatMap((page) => page.data)),
    staleTime: 30_000,
    // Offline, a read would otherwise wait on the skeleton and never offer Retry.
    networkMode: "always",
    placeholderData: keepPreviousData,
  });
  const cursorRefused = useRefusedCursor(query, queryKey);

  return {
    proposals: query.data,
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

interface LatestProposalsOptions {
  readonly clientId?: string;
  readonly limit: number;
  readonly enabled?: boolean;
}

export const useLatestProposals = ({ clientId, limit, enabled = true }: LatestProposalsOptions) =>
  useQuery({
    queryKey: [...listsKey, { clientId, limit }],
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/proposals", {
        params: { query: { clientId, limit } },
        signal,
      });
      return data.data;
    },
    enabled,
    networkMode: "always",
  });

export const useProposal = (id: string) =>
  useQuery({
    queryKey: detailKey(id),
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/proposals/{id}", {
        params: { path: { id } },
        signal,
      });
      return data;
    },
    networkMode: "always",
  });

export const useProposalActivity = (id: string) => {
  const queryKey = activityKey(id);
  const query = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam, signal }) => {
      const { data } = await api.GET("/api/v1/proposals/{id}/activity", {
        params: { path: { id }, query: { cursor: pageParam ?? undefined } },
        signal,
      });
      return data;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    select: ({ pages }) => uniqueById(pages.flatMap((page) => page.data)),
    networkMode: "always",
  });
  const cursorRefused = useRefusedCursor(query, queryKey);

  return {
    activity: query.data,
    error: cursorRefused ? null : query.error,
    isPending: query.isPending,
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isFetchNextPageError: query.isFetchNextPageError && !cursorRefused,
    fetchNextPage: query.fetchNextPage,
    refetch: query.refetch,
  };
};

/** A 422 means "missing" only where the id is the whole input: read, revise and delete. */
export const isProposalMissing = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.code === "VALIDATION_FAILED");

const keep = (queryClient: QueryClient, proposal: Proposal) => {
  queryClient.setQueryData(detailKey(proposal.id), proposal);
  // Not awaited: the change is done, whether or not these have loaded again.
  void queryClient.invalidateQueries({ queryKey: listsKey });
  void queryClient.invalidateQueries({ queryKey: activityKey(proposal.id) });
};

// A read that started before the change would put the older answer back.
const cancelReads = (queryClient: QueryClient, id: string) =>
  Promise.all([
    queryClient.cancelQueries({ queryKey: detailKey(id), exact: true }),
    queryClient.cancelQueries({ queryKey: activityKey(id), exact: true }),
  ]);

// One at a time: each answer is the whole proposal, so an older one would undo a newer change.
const scopeOf = (id: string) => ({ id: `proposal-${id}` });

export const useCreateProposal = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      body,
      idempotencyKey,
    }: {
      readonly body: NewProposal;
      readonly idempotencyKey: string;
    }) => {
      const { data } = await api.POST("/api/v1/proposals", {
        body,
        headers: { "Idempotency-Key": idempotencyKey },
      });
      keep(queryClient, data);
      return data;
    },
  });
};

const useProposalChange = <Input>(
  id: string,
  send: (input: Input) => Promise<{ data: Proposal }>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    scope: scopeOf(id),
    mutationFn: async (input: Input) => {
      const { data } = await send(input);
      await cancelReads(queryClient, id);
      keep(queryClient, data);
      return data;
    },
  });
};

export const useUpdateProposal = (id: string) =>
  useProposalChange(id, (body: ProposalChanges) =>
    api.PATCH("/api/v1/proposals/{id}", { params: { path: { id } }, body }),
  );

export const useSendProposal = (id: string) =>
  useProposalChange(id, ({ idempotencyKey }: { readonly idempotencyKey: string }) =>
    api.POST("/api/v1/proposals/{id}/send", {
      params: { path: { id } },
      headers: { "Idempotency-Key": idempotencyKey },
    }),
  );

export const useReviseProposal = (id: string) =>
  useProposalChange<void>(id, () =>
    api.POST("/api/v1/proposals/{id}/revise", { params: { path: { id } } }),
  );

export const useDeleteProposal = (id: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    scope: scopeOf(id),
    mutationFn: async ({ leave }: { readonly leave: () => Promise<void> }) => {
      await api.DELETE("/api/v1/proposals/{id}", { params: { path: { id } } });
      await cancelReads(queryClient, id);
      void queryClient.invalidateQueries({ queryKey: listsKey });
      // While its page is open, removing the proposal would read it again.
      await leave();
      queryClient.removeQueries({ queryKey: detailKey(id), exact: true });
      queryClient.removeQueries({ queryKey: activityKey(id), exact: true });
    },
  });
};
