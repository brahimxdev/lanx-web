const LOCALE = "en-GB";

const DATE_ONLY = new Intl.DateTimeFormat(LOCALE, { dateStyle: "medium", timeZone: "UTC" });

export const todayIn = (timezone: string, now: Date): string =>
  // en-CA writes dates as YYYY-MM-DD.
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);

export const isOverdue = (dueOn: string, timezone: string, now: Date): boolean =>
  dueOn < todayIn(timezone, now);

export const formatDateOnly = (dateOn: string): string =>
  DATE_ONLY.format(new Date(`${dateOn}T00:00:00.000Z`));

export const formatDateTime = (at: string, timezone: string): string =>
  new Intl.DateTimeFormat(LOCALE, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(at));
