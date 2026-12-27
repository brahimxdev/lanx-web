const MAX_LENGTH = 2048;

// Browsers drop tabs and newlines from addresses, so "/<tab>/evil.example" is another site.
const staysOnSite = (path: string): boolean =>
  URL.canParse(path, window.location.origin) &&
  new URL(path, window.location.origin).origin === window.location.origin;

export const safeRedirect = (value: unknown): string =>
  typeof value === "string" &&
  value.length <= MAX_LENGTH &&
  /^\/(?!\/)[^\\]*$/.test(value) &&
  staysOnSite(value)
    ? value
    : "/";
