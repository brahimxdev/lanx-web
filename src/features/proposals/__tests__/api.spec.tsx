import { QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createQueryClient } from "@/shared/api/query-client";
import { problem } from "@/shared/api/session/__tests__/support";
import { CLIENT_ID, PROPOSALS, aProposal, answerProposals } from "../../../../test/proposals";
import { server } from "../../../../test/server";
import {
  isProposalMissing,
  useCreateProposal,
  useDeleteProposal,
  useLatestProposals,
  useProposal,
  useProposalActivity,
  useProposalList,
  useReviseProposal,
  useSendProposal,
  useUpdateProposal,
} from "../api";

const OLD = aProposal({ id: "1", title: "Old", createdAt: "2026-12-01T09:00:00.000Z" });
const MID = aProposal({ id: "2", title: "Mid", createdAt: "2026-12-02T09:00:00.000Z" });
const NEW = aProposal({ id: "3", title: "New", createdAt: "2026-12-03T09:00:00.000Z" });

const LIST_KEY = [
  "proposals",
  "list",
  { status: undefined, clientId: undefined, q: undefined, sort: "-createdAt" },
];
const detailKey = (id: string) => ["proposals", "detail", id];
const activityKey = (id: string) => ["proposals", "activity", id];
const NO_PAGES = { pages: [], pageParams: [] };

const setUp = <Result,>(hook: () => Result) => {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, ...renderHook(hook, { wrapper }) };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

const titlesOf = (proposals: readonly { title: string }[] | undefined) =>
  proposals?.map(({ title }) => title);

const refuseCursors = (url: string) => {
  const refused: string[] = [];
  server.use(
    http.get(url, ({ request }) => {
      if (!new URL(request.url).searchParams.has("cursor")) return undefined;
      refused.push(request.url);
      return problem(400, "INVALID_CURSOR");
    }),
  );
  return refused;
};

describe("reads", () => {
  it.each([
    ["the list", () => useProposalList({}).error],
    ["the latest", () => useLatestProposals({ limit: 1 }).error],
    ["one proposal", () => useProposal("1").error],
    ["the activity", () => useProposalActivity("1").error],
  ])("of %s fail when offline instead of waiting", async (_name, useError) => {
    onlineManager.setOnline(false);
    try {
      server.use(
        http.get(PROPOSALS, () => problem(500, "INTERNAL")),
        http.get(`${PROPOSALS}/1`, () => problem(500, "INTERNAL")),
        http.get(`${PROPOSALS}/1/activity`, () => problem(500, "INTERNAL")),
      );
      const { result } = setUp(useError);

      await waitFor(() => expect(result.current).not.toBeNull());
    } finally {
      onlineManager.setOnline(true);
    }
  });
});

describe("useProposalList", () => {
  it("asks for the newest first, and keeps that in the cache key", async () => {
    const sent = answerProposals([OLD, NEW]);
    const { result, queryClient } = setUp(() => useProposalList({}));
    await waitFor(() => expect(titlesOf(result.current.proposals)).toEqual(["New", "Old"]));

    expect(sent[0]?.query).toEqual({ sort: "-createdAt" });
    expect(queryClient.getQueryData(LIST_KEY)).toBeDefined();
  });

  it("sends the filter, client, search and sort, and adds the next page", async () => {
    const sent = answerProposals([OLD, MID, NEW], { pageSize: 2 });
    const search = { status: "draft", clientId: CLIENT_ID, q: "PRO", sort: "createdAt" } as const;
    const { result } = setUp(() => useProposalList(search));
    await waitFor(() => expect(titlesOf(result.current.proposals)).toEqual(["Old", "Mid"]));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(titlesOf(result.current.proposals)).toEqual(["Old", "Mid", "New"]));
    expect(result.current.hasNextPage).toBe(false);
    expect(sent.map(({ query }) => query)).toEqual([search, { ...search, cursor: "2" }]);
  });

  it("shows a proposal that is on two pages once", async () => {
    server.use(
      http.get(PROPOSALS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({ data: [MID, OLD], nextCursor: null })
          : HttpResponse.json({ data: [NEW, MID], nextCursor: "next" }),
      ),
    );
    const { result } = setUp(() => useProposalList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(titlesOf(result.current.proposals)).toEqual(["New", "Mid", "Old"]));
  });

  it("starts again from the first page, once, when the cursor is refused", async () => {
    const sent = answerProposals([OLD, MID, NEW], { pageSize: 2 });
    const refused = refuseCursors(PROPOSALS);
    const { result } = setUp(() => useProposalList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(sent).toHaveLength(2));
    await act(settle);
    expect(titlesOf(result.current.proposals)).toEqual(["New", "Mid"]);
    expect(refused).toHaveLength(1);
    expect(sent).toHaveLength(2);
    expect(result.current.error).toBeNull();
    expect(result.current.isFetchNextPageError).toBe(false);
  });

  it("keeps the rows when the next page fails for another reason", async () => {
    answerProposals([OLD, MID, NEW], { pageSize: 2 });
    server.use(
      http.get(PROPOSALS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor") ? problem(500, "INTERNAL") : undefined,
      ),
    );
    const { result } = setUp(() => useProposalList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    expect(titlesOf(result.current.proposals)).toEqual(["New", "Mid"]);
  });
});

describe("useLatestProposals", () => {
  it("reads only as many as asked for, for one client", async () => {
    const sent = answerProposals([OLD, MID, NEW]);
    const { result } = setUp(() => useLatestProposals({ clientId: CLIENT_ID, limit: 2 }));

    await waitFor(() => expect(titlesOf(result.current.data)).toEqual(["New", "Mid"]));
    expect(sent[0]?.query).toEqual({ clientId: CLIENT_ID, limit: "2" });
  });

  it("waits until it is enabled", async () => {
    const sent = answerProposals([OLD]);
    setUp(() => useLatestProposals({ limit: 1, enabled: false }));

    await settle();
    expect(sent).toEqual([]);
  });
});

describe("useProposalActivity", () => {
  const setUpTwoPages = async () => {
    const sent = answerProposals([OLD], { pageSize: 1 });
    const rendered = setUp(() => ({
      update: useUpdateProposal("1"),
      activity: useProposalActivity("1"),
    }));
    await waitFor(() => expect(rendered.result.current.activity.activity).toHaveLength(1));
    await act(() => rendered.result.current.update.mutateAsync({ title: "Changed" }));
    await waitFor(() => expect(rendered.result.current.activity.hasNextPage).toBe(true));
    const actions = () =>
      rendered.result.current.activity.activity?.map(({ action }) => action) ?? [];
    return { sent, actions, ...rendered };
  };

  it("is read again after a change, and adds the next page", async () => {
    const { result, actions } = await setUpTwoPages();
    expect(actions()).toEqual(["proposal.updated"]);

    await act(() => result.current.activity.fetchNextPage());

    await waitFor(() => expect(actions()).toEqual(["proposal.updated", "proposal.created"]));
  });

  it("starts again, once, when the cursor is refused", async () => {
    const { sent, result, actions } = await setUpTwoPages();
    const refused = refuseCursors(`${PROPOSALS}/1/activity`);
    const before = sent.length;

    await act(() => result.current.activity.fetchNextPage());

    await waitFor(() => expect(sent).toHaveLength(before + 1));
    await act(settle);
    expect(actions()).toEqual(["proposal.updated"]);
    expect(refused).toHaveLength(1);
    expect(sent).toHaveLength(before + 1);
    expect(result.current.activity.error).toBeNull();
  });
});

describe("changes", () => {
  const SENT = aProposal({ id: "1", status: "sent", revision: 1, publicUrl: "https://app.test/p" });
  const CHANGES = [
    {
      name: "save",
      useChange: () => {
        const { mutateAsync } = useUpdateProposal("1");
        return () => mutateAsync({ title: "Changed", discount: 30_000 });
      },
      stored: OLD,
      request: {
        method: "PATCH",
        path: "/1",
        body: { title: "Changed", discount: 30_000 },
      },
      answer: { title: "Changed", total: 150_000, problems: ["schedule_mismatch"] },
    },
    {
      name: "send",
      useChange: () => {
        const { mutateAsync } = useSendProposal("1");
        return () => mutateAsync({ idempotencyKey: "key-1" });
      },
      stored: OLD,
      request: { method: "POST", path: "/1/send", idempotencyKey: "key-1" },
      answer: { status: "sent", revision: 1 },
    },
    {
      name: "revise",
      useChange: () => {
        const { mutateAsync } = useReviseProposal("1");
        return () => mutateAsync();
      },
      stored: SENT,
      request: { method: "POST", path: "/1/revise" },
      answer: { status: "draft", revision: 1, publicUrl: null },
    },
  ];

  it.each(CHANGES)(
    "after $name, the detail holds the answer, and the lists and activity are stale",
    async ({ useChange, stored, request, answer }) => {
      const sent = answerProposals([stored]);
      const { result, queryClient } = setUp(useChange);
      queryClient.setQueryData(LIST_KEY, NO_PAGES);
      queryClient.setQueryData(activityKey("1"), NO_PAGES);

      await act(() => result.current());

      expect(sent).toMatchObject([request]);
      expect(queryClient.getQueryData(detailKey("1"))).toMatchObject(answer);
      expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);
      expect(queryClient.getQueryState(activityKey("1"))?.isInvalidated).toBe(true);
    },
  );

  it("adds with the given key, and keeps the new proposal", async () => {
    const sent = answerProposals();
    const { result, queryClient } = setUp(useCreateProposal);
    queryClient.setQueryData(LIST_KEY, NO_PAGES);
    const body = { clientId: CLIENT_ID, title: "Website", currency: "USD" } as const;

    await act(() => result.current.mutateAsync({ body, idempotencyKey: "key-1" }));

    expect(sent).toMatchObject([{ method: "POST", idempotencyKey: "key-1", body }]);
    expect(queryClient.getQueryData(detailKey("proposal-1"))).toMatchObject(body);
    expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);
  });

  it("aren't undone by reads that were still running", async () => {
    answerProposals([OLD]);
    const releases: (() => void)[] = [];
    const hold = () => new Promise<void>((resolve) => releases.push(resolve));
    server.use(
      http.get(
        `${PROPOSALS}/1`,
        async () => {
          await hold();
          return HttpResponse.json(OLD);
        },
        { once: true },
      ),
      http.get(
        `${PROPOSALS}/1/activity`,
        async () => {
          await hold();
          return HttpResponse.json({ data: [], nextCursor: null });
        },
        { once: true },
      ),
    );
    const { result, queryClient } = setUp(() => ({
      proposal: useProposal("1"),
      activity: useProposalActivity("1"),
      send: useSendProposal("1"),
    }));
    await waitFor(() => expect(releases).toHaveLength(2));

    await act(() => result.current.send.mutateAsync({ idempotencyKey: "key-1" }));
    for (const release of releases) release();
    await act(settle);

    expect(queryClient.getQueryData(detailKey("1"))).toMatchObject({ status: "sent" });
    await waitFor(() =>
      expect(result.current.activity.activity?.map(({ action }) => action)).toEqual([
        "proposal.sent",
        "proposal.created",
      ]),
    );
  });
});

describe("useDeleteProposal", () => {
  it("removes the proposal only after its page was left", async () => {
    const sent = answerProposals([OLD]);
    const { result, queryClient } = setUp(() => useDeleteProposal("1"));
    queryClient.setQueryData(LIST_KEY, NO_PAGES);
    queryClient.setQueryData(detailKey("1"), OLD);
    queryClient.setQueryData(activityKey("1"), NO_PAGES);
    let wasThere = false;

    await act(() =>
      result.current.mutateAsync({
        leave: async () => {
          await settle();
          wasThere = queryClient.getQueryData(detailKey("1")) !== undefined;
        },
      }),
    );

    expect(sent).toMatchObject([{ method: "DELETE", path: "/1" }]);
    expect(wasThere).toBe(true);
    expect(queryClient.getQueryState(detailKey("1"))).toBeUndefined();
    expect(queryClient.getQueryState(activityKey("1"))).toBeUndefined();
    expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);
  });

  it("stays, and keeps the proposal, when the API refuses", async () => {
    answerProposals([{ ...OLD, revision: 1 }]);
    const { result, queryClient } = setUp(() => useDeleteProposal("1"));
    queryClient.setQueryData(detailKey("1"), OLD);
    let hasLeft = false;
    const leave = async () => {
      hasLeft = true;
    };

    await act(() =>
      expect(result.current.mutateAsync({ leave })).rejects.toMatchObject({
        code: "PROPOSAL_INVALID_STATE",
      }),
    );

    expect(hasLeft).toBe(false);
    expect(queryClient.getQueryData(detailKey("1"))).toEqual(OLD);
  });
});

describe("isProposalMissing", () => {
  it.each([
    [404, "NOT_FOUND", true],
    [422, "VALIDATION_FAILED", true],
    [500, "INTERNAL", false],
  ] as const)("reads a %i %s as missing: %s", async (status, code, missing) => {
    server.use(http.get(`${PROPOSALS}/abc`, () => problem(status, code)));
    const { result } = setUp(() => useProposal("abc"));
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(isProposalMissing(result.current.error)).toBe(missing);
  });

  it("isn't true of a lost connection", () => {
    expect(isProposalMissing(new TypeError("offline"))).toBe(false);
  });
});
