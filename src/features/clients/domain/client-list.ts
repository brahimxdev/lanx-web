import type { paths } from "@/shared/api/schema";
import type { Choice } from "@/shared/list/choice";
import type { Client } from "./client-schema";

export type ClientListQuery = NonNullable<paths["/api/v1/clients"]["get"]["parameters"]["query"]>;
export type ClientStatusFilter = NonNullable<ClientListQuery["status"]>;
export type ClientSort = NonNullable<ClientListQuery["sort"]>;

export interface ClientListSearch {
  readonly status?: Exclude<ClientStatusFilter, "active">;
  readonly q?: string;
  readonly sort?: Exclude<ClientSort, "name">;
}

export const STATUSES: readonly Choice<ClientStatusFilter>[] = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
  { value: "all", label: "All" },
];

export const SORTS: readonly Choice<ClientSort>[] = [
  { value: "name", label: "Name A–Z" },
  { value: "-name", label: "Name Z–A" },
  { value: "-createdAt", label: "Newest" },
  { value: "createdAt", label: "Oldest" },
];

const MAX_SEARCH_LENGTH = 100;

// The router reads `?q=2026` as a number.
const searchText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value).trim().slice(0, MAX_SEARCH_LENGTH)
    : "";

export const clientListSearch = (search: Record<string, unknown>): ClientListSearch => {
  const status = STATUSES.find(({ value }) => value === search.status)?.value;
  const sort = SORTS.find(({ value }) => value === search.sort)?.value;
  const q = searchText(search.q);
  return {
    ...(status && status !== "active" && { status }),
    ...(q && { q }),
    ...(sort && sort !== "name" && { sort }),
  };
};

/** A client renamed while paging can come back on a later page. */
export const uniqueClients = (clients: readonly Client[]): readonly Client[] => {
  const seen = new Set<string>();
  return clients.filter(({ id }) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};
