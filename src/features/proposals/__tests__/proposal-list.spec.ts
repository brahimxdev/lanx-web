import { describe, expect, it } from "vitest";
import { CLIENT_ID } from "../../../../test/proposals";
import { STATUSES, proposalListSearch } from "../domain/proposal-list";

describe("proposalListSearch", () => {
  it("leaves out what is invalid, and turns a number back into text", () => {
    const search = { status: "x", sort: "age", q: 2026, clientId: "abc" };
    expect(proposalListSearch(search)).toEqual({ q: "2026" });
  });

  it("leaves out the defaults", () => {
    expect(proposalListSearch({ status: "all", sort: "-createdAt", q: " " })).toEqual({});
  });

  it("keeps a filter, a search, a sort and a client", () => {
    const search = { status: "sent", q: "website", sort: "createdAt", clientId: CLIENT_ID };
    expect(proposalListSearch(search)).toEqual(search);
  });

  it.each(STATUSES.filter(({ value }) => value !== "all"))("keeps $value", ({ value }) => {
    expect(proposalListSearch({ status: value })).toEqual({ status: value });
  });

  it.each([null, 7, ["a"], { a: 1 }])("ignores a client of %j", (clientId) => {
    expect(proposalListSearch({ clientId })).toEqual({});
  });
});
