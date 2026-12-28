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
      oidcProviders: [],
    });
  });

  it("names a missing variable", () => {
    expect(() => parseConfig({})).toThrow("VITE_API_URL is not set");
  });

  it.each([
    ["", []],
    ["google", ["google"]],
    [" github , google,,github", ["github", "google"]],
  ])("reads the sign-in providers in %j", (list, oidcProviders) => {
    expect(
      parseConfig({ VITE_API_URL: "https://api.lanx.test", VITE_OIDC_PROVIDERS: list }),
    ).toMatchObject({ oidcProviders });
  });

  it.each(["gogle", "google,facebook", "Google"])("rejects the providers %j", (list) => {
    expect(() =>
      parseConfig({ VITE_API_URL: "https://api.lanx.test", VITE_OIDC_PROVIDERS: list }),
    ).toThrow("VITE_OIDC_PROVIDERS must be a list of google, github");
  });

  it.each(["", "localhost:3000", "ftp://api.test", "http://api.test/", "http://api.test/api/v1"])(
    "rejects %j",
    (value) => {
      expect(() => parseConfig({ VITE_API_URL: value })).toThrow("VITE_API_URL must be an origin");
    },
  );
});
