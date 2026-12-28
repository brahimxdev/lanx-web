import { describe, expect, it } from "vitest";
import { providerLink } from "../domain/provider-link";

const link = (redirectTo: string) =>
  new URL(
    providerLink({
      apiUrl: "http://api.test",
      provider: "github",
      redirectTo,
      origin: window.location.origin,
    }),
  );
const pathSent = (redirectTo: string) => link(redirectTo).searchParams.get("redirectTo");

describe("providerLink", () => {
  it("points at the provider's login on the API", () => {
    const { origin, pathname } = link("/");
    expect(origin + pathname).toBe("http://api.test/api/v1/auth/oidc/github/login");
  });

  it.each([
    ["/clients?name=Zoë", "/clients?name=Zo%C3%AB"],
    ["/a b?c=d e#f g", "/a%20b?c=d%20e#f%20g"],
    ["/clients?name=Zo%C3%AB&page=2", "/clients?name=Zo%C3%AB&page=2"],
  ])("encodes %s", (path, expected) => {
    expect(pathSent(path)).toBe(expected);
    // The API's own rule.
    expect(pathSent(path)).toMatch(/^\/(?!\/)[\x21-\x7e]*$/);
  });

  it.each([
    ["another site", "https://evil.example"],
    ["another host", "//evil.example"],
    ["a path that becomes another host", "/a/..//evil.example"],
    ["a path that is too long once encoded", `/${"ë".repeat(1000)}`],
  ])("sends / for %s", (_name, path) => {
    expect(pathSent(path)).toBe("/");
  });
});
