import type { Client } from "./client-schema";

const joined = (parts: readonly (string | null)[], separator: string) =>
  parts.filter(Boolean).join(separator);

export const addressLines = (client: Client, countryName: string | null): readonly string[] =>
  [
    client.addressLine1,
    client.addressLine2,
    joined([client.city, joined([client.region, client.postalCode], " ")], ", "),
    countryName ?? client.country,
  ].filter((line): line is string => Boolean(line));

export const mailtoHref = (email: string): string =>
  `mailto:${encodeURIComponent(email).replaceAll("%40", "@")}`;

export const telHref = (phone: string): string | null => {
  const looksLikeNumber = /^[\d\s+().-]+$/.test(phone) && phone.replace(/\D/g, "").length >= 3;
  return looksLikeNumber ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
};

export const personName = ({ firstName, lastName, displayName }: Client): string | null => {
  const name = joined([firstName, lastName], " ");
  return name === "" || name === displayName ? null : name;
};
