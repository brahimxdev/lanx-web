import { describe, expect, it } from "vitest";
import { type BusinessFields, businessChanges, businessSchema } from "../domain/business-schema";

const BLANK: BusinessFields = {
  businessName: "",
  legalName: "",
  profession: null,
  professionOther: "",
  website: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  region: "",
  postalCode: "",
  country: null,
  taxId: "",
};
const parse = (fields: Partial<BusinessFields>) =>
  businessSchema.safeParse({ ...BLANK, ...fields });

it("accepts a form left blank", () => {
  expect(parse({}).data).toEqual(BLANK);
});

it.each([
  ["businessName", 200],
  ["legalName", 200],
  ["professionOther", 100],
  ["phone", 40],
  ["addressLine1", 200],
  ["addressLine2", 200],
  ["city", 100],
  ["region", 100],
  ["postalCode", 20],
  ["taxId", 50],
] as const)("%s has at most %i characters, after trimming", (name, max) => {
  expect(parse({ [name]: ` ${"a".repeat(max)} ` }).data?.[name]).toBe("a".repeat(max));
  expect(parse({ [name]: "a".repeat(max + 1) }).error?.issues).toMatchObject([
    { path: [name], message: `Use at most ${max} characters.` },
  ]);
});

describe("website", () => {
  it("gets a scheme, and is refused with another one", () => {
    expect(parse({ website: " okafor.studio " }).data?.website).toBe("https://okafor.studio");
    expect(parse({ website: "ftp://okafor.studio" }).success).toBe(false);
  });

  it("has at most 200 characters with its scheme", () => {
    const path = "a".repeat(200 - "https://a.test/".length);
    expect(parse({ website: `a.test/${path}` }).data?.website).toHaveLength(200);
    expect(parse({ website: `a.test/${path}a` }).success).toBe(false);
  });
});

describe("businessChanges", () => {
  const values = (fields: Partial<BusinessFields>) => businessSchema.parse({ ...BLANK, ...fields });

  it("has only what changed, with blank as null", () => {
    expect(businessChanges(values({ city: "Lagos" }), { city: true, taxId: true })).toEqual({
      city: "Lagos",
      taxId: null,
    });
  });

  it("has professionOther only with Other", () => {
    const dirty = { profession: true, professionOther: true };
    expect(
      businessChanges(values({ profession: "other", professionOther: "Type designer" }), dirty),
    ).toEqual({ profession: "other", professionOther: "Type designer" });
    expect(
      businessChanges(values({ profession: "tutor", professionOther: "Type designer" }), dirty),
    ).toEqual({ profession: "tutor" });
  });
});
