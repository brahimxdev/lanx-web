import { expect, it } from "vitest";
import { profileSchema } from "../domain/profile-schema";

const PROFILE = { firstName: "Ada", lastName: "Obi", timezone: "Africa/Lagos" };
const messageFor = (changes: object) =>
  profileSchema.safeParse({ ...PROFILE, ...changes }).error?.issues[0]?.message;

it("trims the names, and makes a blank last name null", () => {
  expect(profileSchema.parse({ ...PROFILE, firstName: " Ada ", lastName: "  " })).toEqual({
    ...PROFILE,
    lastName: null,
  });
});

it.each([
  [{ firstName: "a".repeat(100), lastName: "b".repeat(100) }, undefined],
  [{ firstName: "  " }, "Enter your first name."],
  [{ firstName: "a".repeat(101) }, "Use at most 100 characters."],
  [{ lastName: "a".repeat(101) }, "Use at most 100 characters."],
  [{ timezone: null }, "Choose a timezone."],
  [{ timezone: "a".repeat(65) }, "Choose a timezone."],
])("checks the limits (%#)", (changes, message) => {
  expect(messageFor(changes)).toBe(message);
});
