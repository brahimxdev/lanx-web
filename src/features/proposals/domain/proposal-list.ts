import { z } from "zod/mini";
import type { Choice } from "@/shared/list/choice";
import { searchText } from "@/shared/list/search-text";
import { uniqueById } from "@/shared/list/unique-by-id";
import type { ProposalListItem, ProposalListQuery, ProposalStatus } from "./proposal";

export type ProposalStatusFilter = ProposalStatus | "all";
export type ProposalSort = NonNullable<ProposalListQuery["sort"]>;

export interface ProposalListSearch {
  readonly status?: ProposalStatus;
  readonly q?: string;
  readonly sort?: Exclude<ProposalSort, "-createdAt">;
  readonly clientId?: string;
}

export const STATUSES: readonly Choice<ProposalStatusFilter>[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "sent", label: "Sent" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
  { value: "expired", label: "Expired" },
];

export const SORTS: readonly Choice<ProposalSort>[] = [
  { value: "-createdAt", label: "Newest" },
  { value: "createdAt", label: "Oldest" },
];

const uuid = z.uuid();

export const proposalListSearch = (search: Record<string, unknown>): ProposalListSearch => {
  const status = STATUSES.find(({ value }) => value === search.status)?.value;
  const sort = SORTS.find(({ value }) => value === search.sort)?.value;
  const q = searchText(search.q);
  // The API refuses the whole list for an id that isn't a UUID.
  const clientId = uuid.safeParse(search.clientId).data;
  return {
    ...(status && status !== "all" && { status }),
    ...(q && { q }),
    ...(sort && sort !== "-createdAt" && { sort }),
    ...(clientId && { clientId }),
  };
};

export const uniqueProposals = uniqueById<ProposalListItem>;
