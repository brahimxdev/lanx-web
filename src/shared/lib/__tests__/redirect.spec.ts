import { describe, expect, it } from "vitest";
import { safeRedirect } from "../redirect";

describe("safeRedirect", () => {
  it.each(["/", "/proposals/123", "/clients?q=a%20b#top", "/a//b", `/${"a".repeat(2047)}`])(
    "keeps %s",
    (path) => {
      expect(safeRedirect(path)).toBe(path);
    },
  );

  it.each([
    "//evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "/\\evil.example",
    "/a\\b",
    "/\t/evil.example",
    "/\n/evil.example",
    " /proposals",
    "proposals",
    "",
    `/${"a".repeat(2048)}`,
    undefined,
    null,
    42,
  ])("sends %j to /", (value) => {
    expect(safeRedirect(value)).toBe("/");
  });
});
