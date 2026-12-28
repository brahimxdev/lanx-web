import { expect, it } from "vitest";
import { isWebsite, withScheme } from "../domain/website";

it.each([
  ["okafor.studio", "https://okafor.studio"],
  ["okafor.studio:8080/work", "https://okafor.studio:8080/work"],
  ["https://okafor.studio", "https://okafor.studio"],
  ["HTTP://okafor.studio", "HTTP://okafor.studio"],
  ["ftp://okafor.studio", "ftp://okafor.studio"],
  ["", ""],
])("withScheme(%j) is %j", (typed, website) => {
  expect(withScheme(typed)).toBe(website);
});

it.each([
  ["https://okafor.studio", true],
  ["http://okafor.studio/work?a=1", true],
  ["ftp://okafor.studio", false],
  ["https://my studio", false],
  ["https://ada@okafor.studio", false],
  ["https://javascript:alert(1)", false],
  ["", false],
])("isWebsite(%j) is %j", (website, expected) => {
  expect(isWebsite(website)).toBe(expected);
});
