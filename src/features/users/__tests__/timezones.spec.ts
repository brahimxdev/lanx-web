import { expect, it } from "vitest";
import { timezoneOptions } from "../domain/timezones";

const valuesOf = (saved: string, listed: readonly string[]) =>
  timezoneOptions(saved, listed).map(({ value }) => value);

it("adds UTC when the browser leaves it out, and never twice", () => {
  expect(valuesOf("Africa/Lagos", ["Africa/Lagos"])).toEqual(["UTC", "Africa/Lagos"]);
  expect(valuesOf("UTC", ["Africa/Lagos", "UTC"])).toEqual(["UTC", "Africa/Lagos"]);
});

it("adds a saved zone the browser doesn't list, in its place", () => {
  expect(valuesOf("Asia/Kolkata", ["Asia/Calcutta", "Asia/Tokyo"])).toEqual([
    "UTC",
    "Asia/Calcutta",
    "Asia/Kolkata",
    "Asia/Tokyo",
  ]);
});

it("shows spaces, but keeps the value", () => {
  expect(timezoneOptions("America/New_York", [])).toContainEqual({
    value: "America/New_York",
    label: "America/New York",
  });
});
