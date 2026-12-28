export interface TimezoneOption {
  readonly value: string;
  readonly label: string;
}

export const timezoneLabel = (timezone: string): string => timezone.replaceAll("_", " ");

/** Some browsers leave out `UTC`, or list a saved zone under its older name only. */
export const timezoneOptions = (
  saved: string,
  listed: readonly string[] = Intl.supportedValuesOf("timeZone"),
): readonly TimezoneOption[] =>
  [...new Set(["UTC", ...[...listed, saved].toSorted((a, b) => a.localeCompare(b))])].map(
    (value) => ({ value, label: timezoneLabel(value) }),
  );
