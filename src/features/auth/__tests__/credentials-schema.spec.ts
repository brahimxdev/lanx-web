import { describe, expect, it } from "vitest";
import { credentialsSchema } from "../domain/credentials-schema";

const check = (email: string, password: string) => {
  const { data, error } = credentialsSchema.safeParse({ email, password });
  return data ?? error?.issues[0]?.message;
};
const emailOf = (length: number) => {
  const domain = `${"d".repeat(60)}.${"d".repeat(60)}.${"d".repeat(60)}.com`;
  return `${"a".repeat(length - domain.length - 1)}@${domain}`;
};

describe("email", () => {
  it("is trimmed and lowercased", () => {
    expect(check("  Ada@Example.COM ", "x")).toEqual({ email: "ada@example.com", password: "x" });
  });

  it.each([
    ["", "Enter your email."],
    ["   ", "Enter your email."],
    ["ada", "Enter a valid email, such as ada@example.com."],
    [emailOf(255), "Use at most 254 characters."],
  ])("refuses %j", (email, message) => {
    expect(check(email, "x")).toBe(message);
  });

  it("can have 254 characters", () => {
    expect(emailOf(254)).toHaveLength(254);
    expect(check(emailOf(254), "x")).toEqual({ email: emailOf(254), password: "x" });
  });
});

describe("password", () => {
  it.each([["x"], ["  spaces kept  "], ["x".repeat(128)], ["😀".repeat(128)]])(
    "accepts %j unchanged",
    (password) => {
      expect(check("ada@example.com", password)).toEqual({ email: "ada@example.com", password });
    },
  );

  it.each([
    ["", "Enter your password."],
    ["x".repeat(129), "Use at most 128 characters."],
    ["😀".repeat(129), "Use at most 128 characters."],
  ])("refuses %j", (password, message) => {
    expect(check("ada@example.com", password)).toBe(message);
  });
});
