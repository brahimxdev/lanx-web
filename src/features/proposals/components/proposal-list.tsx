import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { useClient } from "@/features/clients";
import { useCurrencies } from "@/shared/api/reference";
import {
  FilterLinks,
  ListStatus,
  LoadMore,
  SearchInput,
  SortMenu,
  useAnsweredSearch,
  useFocusAfterMore,
} from "@/shared/list";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/empty-state";
import { ErrorMessage } from "@/shared/ui/error-message";
import { PageHeader } from "@/shared/ui/page-header";
import { useProposalList } from "../api";
import {
  type ProposalListSearch,
  SORTS,
  STATUSES,
  proposalListSearch,
} from "../domain/proposal-list";
import { ProposalTable, ProposalTableSkeleton } from "./proposal-table";

interface NoProposalsProps {
  readonly search: ProposalListSearch;
  readonly onClear: () => void;
}

const NoProposals = ({ search: { q, clientId, status }, onClear }: NoProposalsProps) => {
  if (q !== undefined) {
    return (
      <div className="wrap-anywhere">
        <EmptyState
          title={`No proposals match “${q}”`}
          action={
            <Button variant="outline" onClick={onClear}>
              Clear search
            </Button>
          }
        >
          Search looks at titles and numbers.
        </EmptyState>
      </div>
    );
  }
  if (clientId !== undefined) return <EmptyState title="No proposals for this client" />;
  return status === undefined ? (
    <EmptyState title="No proposals yet">
      Write what you’ll do and what it costs. Your client can accept it online.
    </EmptyState>
  ) : (
    <EmptyState title={`No ${status} proposals`}>Proposals with this status show here.</EmptyState>
  );
};

interface ClientFilterProps {
  readonly clientId: string;
  readonly search: ProposalListSearch;
  readonly onShowAll: () => void;
}

const ClientFilter = ({ clientId, search, onShowAll }: ClientFilterProps) => {
  const { data } = useClient(clientId);
  return (
    <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-sm">
      <span className="min-w-0 wrap-anywhere">
        Only proposals for {data?.displayName ?? "one client"}
      </span>
      <Link
        to="/proposals"
        search={proposalListSearch({ ...search, clientId: undefined })}
        onClick={onShowAll}
        className="text-link -my-3 inline-block py-3 font-semibold hover:underline"
      >
        Show all
      </Link>
    </p>
  );
};

const statusText = (count: number): string => {
  if (count === 0) return "No proposals match";
  return count === 1 ? "1 proposal shown" : `${count} proposals shown`;
};

interface ProposalListProps {
  readonly search: ProposalListSearch;
  readonly onSearchChange: (
    next: ProposalListSearch,
    options: { readonly replace: boolean },
  ) => void;
}

export const ProposalList = ({ search, onSearchChange }: ProposalListProps) => {
  const list = useProposalList(search);
  const { data: currencies, error: currenciesError, refetch: refetchCurrencies } = useCurrencies();
  const { proposals } = list;
  const isReady = proposals !== undefined && currencies !== undefined;
  const searchBox = useRef<HTMLInputElement>(null);
  const { results, table, more, rememberCount } = useFocusAfterMore(list, proposals?.length ?? 0);
  const shown = useAnsweredSearch(search, list.isPlaceholderData);

  const change = (changes: Record<string, string>, replace = false) =>
    onSearchChange(proposalListSearch({ ...search, ...changes }), { replace });

  const loadMore = () => {
    rememberCount();
    void list.fetchNextPage();
  };

  const clearSearch = () => {
    change({ q: "" }, true);
    searchBox.current?.focus();
  };

  const retry = () => {
    void list.refetch();
    void refetchCurrencies();
    results.current?.focus();
  };

  const content = () => {
    if (!isReady) {
      const error =
        (proposals === undefined ? list.error : null) ??
        (currencies === undefined ? currenciesError : null);
      return error === null ? (
        <ProposalTableSkeleton />
      ) : (
        <ErrorMessage
          error={error}
          action={
            <Button variant="outline" onClick={retry}>
              Retry
            </Button>
          }
        />
      );
    }
    if (proposals.length === 0) return <NoProposals search={shown} onClear={clearSearch} />;
    return (
      <>
        <ProposalTable
          ref={table}
          proposals={proposals}
          currencies={currencies}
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
      <PageHeader title="Proposals" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterLinks
          label="Status"
          choices={STATUSES}
          current={search.status ?? "all"}
          linkFor={(status) => ({
            to: "/proposals",
            search: proposalListSearch({ ...search, status }),
          })}
        />
        <div className="w-full max-md:order-first md:ml-auto md:w-70">
          <SearchInput
            ref={searchBox}
            label="Search proposals"
            value={search.q ?? ""}
            onSearch={(q) => change({ q }, true)}
          />
        </div>
        <div>
          <SortMenu
            choices={SORTS}
            current={search.sort ?? "-createdAt"}
            onChange={(sort) => change({ sort })}
          />
        </div>
      </div>
      {search.clientId !== undefined && (
        <ClientFilter
          clientId={search.clientId}
          search={search}
          onShowAll={() => results.current?.focus()}
        />
      )}
      <ListStatus>{isReady ? statusText(proposals.length) : ""}</ListStatus>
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
