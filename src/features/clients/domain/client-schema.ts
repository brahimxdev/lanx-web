import { z } from "zod/mini";
import type { paths } from "@/shared/api/schema";
import { changedFields } from "@/shared/form/changed-fields";

export type Client =
  paths["/api/v1/clients/{id}"]["get"]["responses"][200]["content"]["application/json"];
export type NewClient =
  paths["/api/v1/clients"]["post"]["requestBody"]["content"]["application/json"];
export type ClientChanges =
  paths["/api/v1/clients/{id}"]["patch"]["requestBody"]["content"]["application/json"];

const atMost = (max: number) => z.maxLength(max, `Use at most ${max} characters.`);
const text = (max: number) => z.string().check(z.trim(), atMost(max));

export const clientSchema = z
  .object({
    companyName: text(200),
    firstName: text(100),
    lastName: text(100),
    // Never `abort`: Zod would then skip the name rule below.
    email: z
      .string()
      .check(
        z.trim(),
        z.minLength(1, "Enter an email address."),
        atMost(254),
        z.email("Enter a valid email address."),
      ),
    phone: text(40),
    addressLine1: text(200),
    addressLine2: text(200),
    city: text(100),
    region: text(100),
    postalCode: text(20),
    // The options come from the API, so the code isn't checked again here.
    country: z.pipe(
      z.nullable(z.string()),
      z.transform((value) => value as NonNullable<NewClient["country"]> | null),
    ),
    taxId: text(50),
    notes: text(5000),
  })
  .check(
    z.refine(({ companyName, firstName }) => companyName !== "" || firstName !== "", {
      path: ["companyName"],
      error: "Enter a company name or a first name.",
    }),
  );

export type ClientFields = z.input<typeof clientSchema>;
export type ClientValues = z.output<typeof clientSchema>;

export const clientFieldsOf = (client?: Client): ClientFields => ({
  companyName: client?.companyName ?? "",
  firstName: client?.firstName ?? "",
  lastName: client?.lastName ?? "",
  email: client?.email ?? "",
  phone: client?.phone ?? "",
  addressLine1: client?.addressLine1 ?? "",
  addressLine2: client?.addressLine2 ?? "",
  city: client?.city ?? "",
  region: client?.region ?? "",
  postalCode: client?.postalCode ?? "",
  country: client?.country ?? null,
  taxId: client?.taxId ?? "",
  notes: client?.notes ?? "",
});

export const newClientOf = (values: ClientValues): NewClient =>
  Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== "" && value !== null),
  ) as NewClient;

export const clientChanges = (
  values: ClientValues,
  dirty: Partial<Record<keyof ClientFields, unknown>>,
): ClientChanges => changedFields(values, dirty) as ClientChanges;
