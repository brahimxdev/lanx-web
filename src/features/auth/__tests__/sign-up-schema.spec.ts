import { describe, expect, it } from "vitest";
import { signUpSchema } from "../domain/sign-up-schema";

const VALID = {
  firstName: "Ada",
  lastName: "Okafor",
  email: "ada@example.com",
  password: "0123456789",
};
const check = (change: Partial<typeof VALID>) => {
  const { data, error } = signUpSchema.safeParse({ ...VALID, ...change });
  return data ?? error?.issues[0]?.message;
};

it("trims names and the email, but not the password", () => {
  expect(
    check({
      firstName: " Ada ",
      lastName: " Okafor ",
      email: " Ada@Example.com ",
      password: "  spaces  ",
    }),
  ).toEqual({ ...VALID, password: "  spaces  " });
});

it.each(["", "   "])("sends the last name %j as null", (lastName) => {
  expect(check({ lastName })).toEqual({ ...VALID, lastName: null });
});

describe("limits", () => {
  it.each([
    ["firstName", "x".repeat(100)],
    ["lastName", "x".repeat(100)],
    ["password", "x".repeat(128)],
    ["password", "😀".repeat(10)],
    ["password", "😀".repeat(128)],
  ])("accepts %s %j", (field, value) => {
    expect(check({ [field]: value })).toEqual({ ...VALID, [field]: value });
  });

  it.each([
    ["firstName", "  ", "Enter your first name."],
    ["firstName", "x".repeat(101), "Use at most 100 characters."],
    ["lastName", "x".repeat(101), "Use at most 100 characters."],
    ["email", "ada", "Enter a valid email, such as ada@example.com."],
    ["password", "x".repeat(9), "Use at least 10 characters."],
    ["password", "😀".repeat(9), "Use at least 10 characters."],
    ["password", "x".repeat(129), "Use at most 128 characters."],
  ])("refuses %s %j", (field, value, message) => {
    expect(check({ [field]: value })).toBe(message);
  });
});
