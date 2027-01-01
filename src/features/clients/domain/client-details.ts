import type { Client } from "./client-schema";

export const mailtoHref = (email: string): string =>
  `mailto:${encodeURIComponent(email).replaceAll("%40", "@")}`;

export const telHref = (phone: string): string | null => {
  const looksLikeNumber = /^[\d\s+().-]+$/.test(phone) && phone.replace(/\D/g, "").length >= 3;
  return looksLikeNumber ? `tel:${phone.replace(/[^\d+]/g, "")}` : null;
};

export const personName = ({ firstName, lastName, displayName }: Client): string | null => {
  const name = [firstName, lastName].filter(Boolean).join(" ");
  return name === "" || name === displayName ? null : name;
};
