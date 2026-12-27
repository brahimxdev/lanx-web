import { describe, expect, it } from "vitest";
import { z } from "zod/mini";
import { parseConfig } from "../config";

it("stops Zod from using eval, which the content policy blocks", () => {
  expect(z.config().jitless).toBe(true);
});

describe("parseConfig", () => {
  it("accepts an origin", () => {
    expect(parseConfig({ VITE_API_URL: "https://api.lanx.test" })).toEqual({
      apiUrl: "https://api.lanx.test",
    });
  });

  it("names a missing variable", () => {
    expect(() => parseConfig({})).toThrow("VITE_API_URL is not set");
  });

  it.each(["", "localhost:3000", "ftp://api.test", "http://api.test/", "http://api.test/api/v1"])(
    "rejects %j",
    (value) => {
      expect(() => parseConfig({ VITE_API_URL: value })).toThrow("VITE_API_URL must be an origin");
    },
  );
});
