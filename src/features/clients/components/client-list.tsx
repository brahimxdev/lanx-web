import { Link } from "@tanstack/react-router";
import { useLayoutEffect, useRef, useState } from "react";
import { FilterLinks, ListStatus, LoadMore, SearchInput, SortMenu } from "@/shared/list";
import { Button, buttonVariants } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { PageHeader } from "@/shared/ui/page-header";
import { useClientList } from "../api";
import {
  type ClientListSearch,
  type ClientStatusFilter,
  SORTS,
  STATUSES,
  clientListSearch,
} from "../domain/client-list";
import { ClientTable, ClientTableSkeleton } from "./client-table";

const ADD = "Add the people and companies you work for.";
const EMPTY: Readonly<Record<ClientStatusFilter, { title: string; text: string }>> = {
  active: { title: "No active clients", text: ADD },
  archived: { title: "No archived clients", text: "Clients you archive are kept here." },
  all: { title: "No clients yet", text: ADD },
};

interface NoClientsProps {
  readonly search: ClientListSearch;
  readonly onClear: () => void;
}

const NoClients = ({ search, onClear }: NoClientsProps) => {
  const { q } = search;
  const status: ClientStatusFilter = search.status ?? "active";
  if (q === undefined) {
    return <EmptyState title={EMPTY[status].title}>{EMPTY[status].text}</EmptyState>;
  }
  return (
    <div className="wrap-anywhere">
      <EmptyState
        title={`No clients match “${q}”`}
        action={
          <Button variant="outline" onClick={onClear}>
            Clear search
          </Button>
        }
      >
        Search looks at names and email addresses.
        {status === "active" && " Archived clients are under All."}
      </EmptyState>
    </div>
  );
};

const statusText = (count: number): string => {
  if (count === 0) return "No clients match";
  return count === 1 ? "1 client shown" : `${count} clients shown`;
};

interface ClientListProps {
  readonly search: ClientListSearch;
  readonly onSearchChange: (next: ClientListSearch, options: { readonly replace: boolean }) => void;
}

export const ClientList = ({ search, onSearchChange }: ClientListProps) => {
  const list = useClientList(search);
  const { clients } = list;
  const searchBox = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLElement>(null);
  const table = useRef<HTMLTableElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const countBefore = useRef<number | null>(null);

  // While other results load, the old rows keep the words of the search they answer.
  const [answered, setAnswered] = useState(search);
  if (!list.isPlaceholderData && answered !== search) setAnswered(search);
  const shown = list.isPlaceholderData ? answered : search;

  useLayoutEffect(() => {
    const before = countBefore.current;
    if (before === null || list.isFetchingNextPage) return;
    countBefore.current = null;
    const { activeElement } = document;
    const hasMovedOn = activeElement !== document.body && !more.current?.contains(activeElement);
    if (hasMovedOn || list.isFetchNextPageError) return;
    const names = table.current?.querySelectorAll<HTMLElement>("[data-client-name]");
    (names?.[before] ?? results.current)?.focus();
  }, [clients, list.isFetchingNextPage, list.isFetchNextPageError]);

  const change = (changes: Record<string, string>, replace = false) =>
    onSearchChange(clientListSearch({ ...search, ...changes }), { replace });

  const loadMore = () => {
    countBefore.current = clients?.length ?? 0;
    void list.fetchNextPage();
  };

  const clearSearch = () => {
    change({ q: "" }, true);
    searchBox.current?.focus();
  };

  const retry = () => {
    void list.refetch();
    results.current?.focus();
  };

  const content = () => {
    if (clients === undefined) {
      return list.error === null ? (
        <ClientTableSkeleton />
      ) : (
        <ErrorMessage
          error={list.error}
          action={
            <Button variant="outline" onClick={retry}>
              Retry
            </Button>
          }
        />
      );
    }
    if (clients.length === 0) return <NoClients search={shown} onClear={clearSearch} />;
    return (
      <>
        <ClientTable
          ref={table}
          clients={clients}
          hasBadges={shown.status !== undefined}
          isStale={list.isPlaceholderData}
        />
        <div ref={more}>
          <LoadMore
            hasMore={list.hasNextPage}
            isLoading={list.isFetchingNextPage}
            error={list.isFetchNextPageError ? list.error : null}
            onLoadMore={loadMore}
          />
        </div>
      </>
    );
  };

  return (
    <>
      <PageHeader
        title="Clients"
        actions={
          <Link to="/clients/new" className={buttonVariants()}>
            New client
          </Link>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterLinks
          label="Status"
          choices={STATUSES}
          current={search.status ?? "active"}
          linkFor={(status) => ({
            to: "/clients",
            search: clientListSearch({ ...search, status }),
          })}
        />
        <div className="w-full max-md:order-first md:ml-auto md:w-70">
          <SearchInput
            ref={searchBox}
            label="Search clients"
            value={search.q ?? ""}
            onSearch={(q) => change({ q }, true)}
          />
        </div>
        <div>
          <SortMenu
            choices={SORTS}
            current={search.sort ?? "name"}
            onChange={(sort) => change({ sort })}
          />
        </div>
      </div>
      <ListStatus>{clients === undefined ? "" : statusText(clients.length)}</ListStatus>
      <section
        ref={results}
        tabIndex={-1}
        aria-label="Results"
        className="flex flex-col gap-6 outline-none"
      >
        {content()}
      </section>
    </>
  );
};
