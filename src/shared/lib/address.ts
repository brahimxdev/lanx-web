export interface Address {
  readonly line1: string | null;
  readonly line2: string | null;
  readonly city: string | null;
  readonly region: string | null;
  readonly postalCode: string | null;
  readonly country: string | null;
}

const joined = (parts: readonly (string | null)[], separator: string) =>
  parts.filter(Boolean).join(separator);

export const addressLines = (address: Address, countryName: string | null): readonly string[] =>
  [
    address.line1,
    address.line2,
    joined([address.city, joined([address.region, address.postalCode], " ")], ", "),
    countryName ?? address.country,
  ].filter((line): line is string => Boolean(line));
