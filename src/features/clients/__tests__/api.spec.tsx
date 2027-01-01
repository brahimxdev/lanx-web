import { QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createQueryClient } from "@/shared/api/query-client";
import { problem } from "@/shared/api/session/__tests__/support";
import { CLIENTS, aClient, answerClients } from "../../../../test/clients";
import { server } from "../../../../test/server";
import {
  isClientMissing,
  useArchiveClient,
  useClient,
  useClientList,
  useCreateClient,
  useRestoreClient,
  useUpdateClient,
} from "../api";

const ADA = aClient({ id: "1", displayName: "Ada", companyName: "Ada" });
const BOLA = aClient({ id: "2", displayName: "Bola", companyName: "Bola" });
const CHI = aClient({ id: "3", displayName: "Chi", companyName: "Chi" });

const LIST_KEY = ["clients", "list", { status: "active", q: undefined, sort: "name" }];
const detailKey = (id: string) => ["clients", "detail", id];

const setUp = <Result,>(hook: () => Result) => {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { readonly children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, ...renderHook(hook, { wrapper }) };
};

const namesOf = (clients: readonly { displayName: string }[] | undefined) =>
  clients?.map((client) => client.displayName);

describe("useClientList", () => {
  it("fails when offline instead of waiting", async () => {
    onlineManager.setOnline(false);
    try {
      server.use(http.get(CLIENTS, () => problem(500, "INTERNAL")));
      const { result } = setUp(() => useClientList({}));

      await waitFor(() => expect(result.current.error).not.toBeNull());
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it("sends the filter, search and sort, and adds the next page", async () => {
    const sent = answerClients([ADA, BOLA, CHI], { pageSize: 2 });
    const { result } = setUp(() => useClientList({ status: "all", sort: "-name" }));
    await waitFor(() => expect(namesOf(result.current.clients)).toEqual(["Chi", "Bola"]));
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(namesOf(result.current.clients)).toEqual(["Chi", "Bola", "Ada"]));
    expect(result.current.hasNextPage).toBe(false);
    expect(sent.map(({ query }) => query)).toEqual([
      { status: "all", sort: "-name" },
      { status: "all", sort: "-name", cursor: "2" },
    ]);
  });

  it("asks for the API's defaults and keeps them in the cache key", async () => {
    const sent = answerClients([ADA]);
    const { result, queryClient } = setUp(() => useClientList({}));
    await waitFor(() => expect(result.current.clients).toHaveLength(1));

    expect(sent[0]?.query).toEqual({ status: "active", sort: "name" });
    expect(queryClient.getQueryData(LIST_KEY)).toBeDefined();
  });

  it("shows a client that is on two pages once", async () => {
    server.use(
      http.get(CLIENTS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json({ data: [BOLA, CHI], nextCursor: null })
          : HttpResponse.json({ data: [ADA, BOLA], nextCursor: "next" }),
      ),
    );
    const { result } = setUp(() => useClientList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(namesOf(result.current.clients)).toEqual(["Ada", "Bola", "Chi"]));
  });

  it("starts again from the first page, once, when the cursor is refused", async () => {
    const sent = answerClients([ADA, BOLA, CHI], { pageSize: 2 });
    let refused = 0;
    server.use(
      http.get(CLIENTS, ({ request }) => {
        if (!new URL(request.url).searchParams.has("cursor")) return undefined;
        refused += 1;
        return problem(400, "INVALID_CURSOR");
      }),
    );
    const { result } = setUp(() => useClientList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(namesOf(result.current.clients)).toEqual(["Ada", "Bola"]));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(refused).toBe(1);
    expect(sent).toHaveLength(2);
    expect(result.current.error).toBeNull();
    expect(result.current.isFetchNextPageError).toBe(false);
  });

  it("keeps the rows when the next page fails for another reason", async () => {
    answerClients([ADA, BOLA, CHI], { pageSize: 2 });
    server.use(
      http.get(CLIENTS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor") ? problem(500, "INTERNAL") : undefined,
      ),
    );
    const { result } = setUp(() => useClientList({}));
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    await waitFor(() => expect(result.current.isFetchNextPageError).toBe(true));
    expect(namesOf(result.current.clients)).toEqual(["Ada", "Bola"]);
  });
});

describe("useClient", () => {
  it("fails when offline instead of waiting", async () => {
    onlineManager.setOnline(false);
    try {
      server.use(http.get(`${CLIENTS}/1`, () => problem(500, "INTERNAL")));
      const { result } = setUp(() => useClient("1"));

      await waitFor(() => expect(result.current.error).not.toBeNull());
    } finally {
      onlineManager.setOnline(true);
    }
  });
});

describe("changes", () => {
  const CHANGES = [
    {
      name: "save",
      useChange: () => {
        const { mutateAsync } = useUpdateClient("1");
        return () => mutateAsync({ city: "Lagos" });
      },
      stored: ADA,
      path: "/1",
      answer: { city: "Lagos" },
    },
    {
      name: "archive",
      useChange: () => {
        const { mutateAsync } = useArchiveClient("1");
        return () => mutateAsync();
      },
      stored: ADA,
      path: "/1/archive",
      answer: { status: "archived" },
    },
    {
      name: "restore",
      useChange: () => {
        const { mutateAsync } = useRestoreClient("1");
        return () => mutateAsync();
      },
      stored: { ...ADA, status: "archived" as const },
      path: "/1/restore",
      answer: { status: "active" },
    },
  ];

  it.each(CHANGES)(
    "after $name, the detail holds the answer and the lists are stale",
    async ({ useChange, stored, path, answer }) => {
      const sent = answerClients([stored]);
      const { result, queryClient } = setUp(useChange);
      queryClient.setQueryData(LIST_KEY, { pages: [], pageParams: [] });

      await act(() => result.current());

      expect(sent.map((request) => request.path)).toEqual([path]);
      expect(queryClient.getQueryData(detailKey("1"))).toMatchObject(answer);
      expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);
    },
  );

  it("adds with the given key, and keeps the new client", async () => {
    const sent = answerClients();
    const { result, queryClient } = setUp(useCreateClient);
    queryClient.setQueryData(LIST_KEY, { pages: [], pageParams: [] });
    const body = { companyName: "Harbour", email: "a@harbour.example" };

    await act(() => result.current.mutateAsync({ body, idempotencyKey: "key-1" }));

    expect(sent).toMatchObject([{ method: "POST", idempotencyKey: "key-1", body }]);
    expect(queryClient.getQueryData(detailKey("client-1"))).toMatchObject(body);
    expect(queryClient.getQueryState(LIST_KEY)?.isInvalidated).toBe(true);
  });

  it("isn't undone by a read that was still running", async () => {
    answerClients([ADA]);
    let release = () => {};
    let reads = 0;
    server.use(
      http.get(`${CLIENTS}/1`, async () => {
        reads += 1;
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return HttpResponse.json(ADA);
      }),
    );
    const { result, queryClient } = setUp(() => ({
      client: useClient("1"),
      archive: useArchiveClient("1"),
    }));
    await waitFor(() => expect(reads).toBe(1));

    await act(() => result.current.archive.mutateAsync());
    release();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(queryClient.getQueryData(detailKey("1"))).toMatchObject({ status: "archived" });
  });
});

describe("isClientMissing", () => {
  it.each([
    [404, "NOT_FOUND", true],
    [422, "VALIDATION_FAILED", true],
    [500, "INTERNAL", false],
  ] as const)("reads a %i %s as missing: %s", async (status, code, missing) => {
    server.use(http.get(`${CLIENTS}/abc`, () => problem(status, code)));
    const { result } = setUp(() => useClient("abc"));
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(isClientMissing(result.current.error)).toBe(missing);
  });

  it("isn't true of a lost connection", () => {
    expect(isClientMissing(new TypeError("offline"))).toBe(false);
  });
});
