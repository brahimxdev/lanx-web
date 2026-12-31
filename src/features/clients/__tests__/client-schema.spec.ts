import { describe, expect, it } from "vitest";
import { aClient } from "../../../../test/clients";
import {
  type ClientFields,
  clientChanges,
  clientFieldsOf,
  clientSchema,
  newClientOf,
} from "../domain/client-schema";

const BLANK = clientFieldsOf();
const VALID: ClientFields = { ...BLANK, companyName: "Harbour", email: "a@harbour.example" };

const errorsOf = (given: Partial<ClientFields>) =>
  (clientSchema.safeParse({ ...VALID, ...given }).error?.issues ?? []).map(
    ({ path, message }) => [path.join("."), message] as const,
  );

/** The form shows the first message of each field. */
const messageFor = (field: keyof ClientFields, given: Partial<ClientFields>) =>
  errorsOf(given).find(([path]) => path === field)?.[1];

const emailOf = (length: number) => {
  const domain = `${"b".repeat(60)}.`.repeat(3) + "example";
  return `${"a".repeat(length - domain.length - 1)}@${domain}`;
};

describe("clientSchema", () => {
  it.each([
    ["companyName", 200],
    ["firstName", 100],
    ["lastName", 100],
    ["phone", 40],
    ["addressLine1", 200],
    ["addressLine2", 200],
    ["city", 100],
    ["region", 100],
    ["postalCode", 20],
    ["taxId", 50],
    ["notes", 5000],
  ] as const)("takes %s up to %i characters, counted after trimming", (field, max) => {
    expect(errorsOf({ [field]: ` ${"x".repeat(max)} ` })).toEqual([]);
    expect(errorsOf({ [field]: "x".repeat(max + 1) })).toEqual([
      [field, `Use at most ${max} characters.`],
    ]);
  });

  it("takes an email up to 254 characters", () => {
    expect(errorsOf({ email: emailOf(254) })).toEqual([]);
    expect(messageFor("email", { email: emailOf(255) })).toBe("Use at most 254 characters.");
  });

  it("asks for an email, and for a valid one", () => {
    expect(messageFor("email", { email: "  " })).toBe("Enter an email address.");
    expect(messageFor("email", { email: "daniel@" })).toBe("Enter a valid email address.");
  });

  it.each(["companyName", "firstName"] as const)("accepts %s as the only name", (field) => {
    expect(errorsOf({ companyName: "", [field]: "Ada" })).toEqual([]);
  });

  it("refuses a last name alone, on the company name", () => {
    expect(errorsOf({ companyName: "  ", lastName: "Obi" })).toEqual([
      ["companyName", "Enter a company name or a first name."],
    ]);
  });

  it("reports a missing name and a missing or wrong email together", () => {
    for (const email of ["", "daniel@"]) {
      const fields = errorsOf({ companyName: "", email }).map(([path]) => path);
      expect(new Set(fields)).toEqual(new Set(["companyName", "email"]));
    }
  });
});

describe("clientFieldsOf", () => {
  it("turns what isn't set into blank fields", () => {
    expect(clientFieldsOf(aClient({ country: "NG" }))).toMatchObject({
      companyName: "Harbour Coffee Co.",
      firstName: "",
      notes: "",
      country: "NG",
    });
    expect(BLANK).toMatchObject({ companyName: "", email: "", country: null });
  });
});

describe("what is sent", () => {
  const values = clientSchema.parse({ ...VALID, companyName: " Harbour ", city: "  " });

  it("adds only the filled fields, trimmed", () => {
    expect(newClientOf(values)).toEqual({ companyName: "Harbour", email: "a@harbour.example" });
  });

  it("saves only the changed fields, and a cleared one as null", () => {
    expect(clientChanges(values, { companyName: true, city: true, country: true })).toEqual({
      companyName: "Harbour",
      city: null,
      country: null,
    });
    expect(clientChanges(values, {})).toEqual({});
  });
});
