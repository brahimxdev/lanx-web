import { z } from "zod/mini";
import type { paths } from "@/shared/api/schema";
import { changedFields } from "@/shared/form/changed-fields";
import { isWebsite, withScheme } from "./website";

export type BusinessProfile =
  paths["/api/v1/me/business"]["get"]["responses"][200]["content"]["application/json"];
export type BusinessChanges =
  paths["/api/v1/me/business"]["patch"]["requestBody"]["content"]["application/json"];

export const OTHER_PROFESSION = "other";

const text = (max: number) =>
  z.string().check(z.trim(), z.maxLength(max, `Use at most ${max} characters.`));

/** The options come from the API, so the code isn't checked again here. */
const code = <Name extends "country" | "profession">() =>
  z.pipe(
    z.nullable(z.string()),
    z.transform((value) => value as NonNullable<BusinessChanges[Name]> | null),
  );

export const businessSchema = z.object({
  businessName: text(200),
  legalName: text(200),
  profession: code<"profession">(),
  professionOther: text(100),
  website: z.pipe(
    z.pipe(z.string().check(z.trim()), z.transform(withScheme)),
    z.string().check(
      z.refine(
        (website) => website === "" || isWebsite(website),
        "Enter a website, like https://example.com.",
      ),
      z.maxLength(200, "Use at most 200 characters."),
    ),
  ),
  phone: text(40),
  addressLine1: text(200),
  addressLine2: text(200),
  city: text(100),
  region: text(100),
  postalCode: text(20),
  country: code<"country">(),
  taxId: text(50),
});

export type BusinessFields = z.input<typeof businessSchema>;

export const businessFieldsOf = (profile: BusinessProfile): BusinessFields => ({
  businessName: profile.businessName ?? "",
  legalName: profile.legalName ?? "",
  profession: profile.profession,
  professionOther: profile.professionOther ?? "",
  website: profile.website ?? "",
  phone: profile.phone ?? "",
  addressLine1: profile.addressLine1 ?? "",
  addressLine2: profile.addressLine2 ?? "",
  city: profile.city ?? "",
  region: profile.region ?? "",
  postalCode: profile.postalCode ?? "",
  country: profile.country,
  taxId: profile.taxId ?? "",
});

export const businessChanges = (
  values: z.output<typeof businessSchema>,
  dirty: Partial<Record<keyof BusinessFields, unknown>>,
): BusinessChanges => {
  const { professionOther, ...changes } = changedFields(values, dirty);
  return values.profession === OTHER_PROFESSION && professionOther !== undefined
    ? { ...changes, professionOther }
    : changes;
};
