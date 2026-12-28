import { describe, expect, it } from "vitest";
import { requestResetSchema, resetByCodeSchema, resetByLinkSchema } from "../domain/reset-schema";

const messageFor = (password: string) =>
  resetByLinkSchema.safeParse({ password }).error?.issues[0]?.message;

describe("the new password", () => {
  it.each([
    ["10 characters", "x".repeat(10)],
    ["128 characters", "x".repeat(128)],
    ["10 emoji", "😀".repeat(10)],
    ["128 emoji", "😀".repeat(128)],
  ])("can be %s", (_name, password) => {
    expect(resetByLinkSchema.parse({ password })).toEqual({ password });
  });

  it.each([
    ["9 characters", "x".repeat(9), "Use at least 10 characters."],
    ["9 emoji", "😀".repeat(9), "Use at least 10 characters."],
    ["129 characters", "x".repeat(129), "Use at most 128 characters."],
    ["129 emoji", "😀".repeat(129), "Use at most 128 characters."],
  ])("can't be %s", (_name, password, message) => {
    expect(messageFor(password)).toBe(message);
  });
});

it("trims and lowercases the email, but leaves the password", () => {
  expect(requestResetSchema.parse({ email: " Ada@Example.com " })).toEqual({
    email: "ada@example.com",
  });
  expect(
    resetByCodeSchema.parse({ email: " Ada@Example.com ", code: "407912", password: "  Spaces  " }),
  ).toEqual({ email: "ada@example.com", code: "407912", password: "  Spaces  " });
});

it("needs all six digits", () => {
  expect(
    resetByCodeSchema.safeParse({ email: "ada@example.com", code: "4079", password: "0123456789" })
      .error?.issues,
  ).toMatchObject([{ path: ["code"], message: "Enter all 6 digits." }]);
});
