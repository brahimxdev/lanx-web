import { describe, expect, it } from "vitest";
import { aClient } from "../../../../test/clients";
import { clientListSearch, uniqueClients } from "../domain/client-list";

describe("clientListSearch", () => {
  it("leaves out what is invalid, and turns a number back into text", () => {
    expect(clientListSearch({ status: "x", sort: "age", q: 2026 })).toEqual({ q: "2026" });
  });

  it("leaves out the API's defaults", () => {
    expect(clientListSearch({ status: "active", sort: "name", q: "" })).toEqual({});
  });

  it("keeps a filter, a search and a sort", () => {
    const search = { status: "archived", q: "harbour", sort: "-createdAt" };
    expect(clientListSearch(search)).toEqual(search);
  });

  it("trims a search and cuts it at 100 characters", () => {
    expect(clientListSearch({ q: "   " })).toEqual({});
    expect(clientListSearch({ q: ` ${"x".repeat(101)} ` })).toEqual({ q: "x".repeat(100) });
  });

  it.each([true, false])("reads %s as text", (q) => {
    expect(clientListSearch({ q })).toEqual({ q: String(q) });
  });

  it.each([null, ["a"], { a: 1 }])("ignores a search of %j", (q) => {
    expect(clientListSearch({ q })).toEqual({});
  });
});

describe("uniqueClients", () => {
  it("shows a row that is on two pages once, where it came first", () => {
    const first = aClient({ id: "1" });
    const second = aClient({ id: "2" });
    const renamed = aClient({ id: "1", displayName: "Zed" });

    expect(uniqueClients([first, second, renamed])).toEqual([first, second]);
  });
});
