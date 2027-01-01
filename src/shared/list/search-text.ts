const MAX_SEARCH_LENGTH = 100;

// The router reads `?q=2026` as a number.
export const searchText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean"
    ? String(value).trim().slice(0, MAX_SEARCH_LENGTH)
    : "";
