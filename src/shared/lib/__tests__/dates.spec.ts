import { afterEach, describe, expect, it, vi } from "vitest";
import { formatDateTime, isOverdue, todayIn } from "../dates";

describe("todayIn", () => {
  it.each([
    ["Pacific/Kiritimati", "2027-03-15T09:59:59.999Z", "2027-03-15"],
    ["Pacific/Kiritimati", "2027-03-15T10:00:00.000Z", "2027-03-16"],
    ["Africa/Lagos", "2027-03-15T22:59:59.999Z", "2027-03-15"],
    ["Africa/Lagos", "2027-03-15T23:00:00.000Z", "2027-03-16"],
    ["Pacific/Pago_Pago", "2027-03-15T10:59:59.999Z", "2027-03-14"],
    ["Pacific/Pago_Pago", "2027-03-15T11:00:00.000Z", "2027-03-15"],
  ])("in %s at %s is %s", (timezone, now, expected) => {
    expect(todayIn(timezone, new Date(now))).toBe(expected);
  });
});

describe("isOverdue", () => {
  const now = new Date("2027-03-15T10:30:00.000Z");

  it.each([
    ["2027-03-14", "Africa/Lagos", true],
    ["2027-03-15", "Africa/Lagos", false],
    ["2027-03-16", "Africa/Lagos", false],
    ["2027-03-15", "Pacific/Kiritimati", true],
    ["2027-03-14", "Pacific/Pago_Pago", false],
    ["2026-12-31", "Africa/Lagos", true],
  ])("due %s in %s: %s", (dueOn, timezone, expected) => {
    expect(isOverdue(dueOn, timezone, now)).toBe(expected);
  });
});

describe("formatDateOnly", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago"])(
    "keeps the day on a device in %s",
    async (tz) => {
      vi.stubEnv("TZ", tz);
      vi.resetModules();
      const dates = await import("../dates");

      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz);
      expect(dates.formatDateOnly("2027-01-31")).toBe("31 January 2027");
    },
  );
});

describe("formatDateTime", () => {
  it("shows the time in the given timezone", () => {
    const at = "2026-12-15T23:30:00.000Z";

    expect(formatDateTime(at, "Asia/Tokyo")).toBe("16 December 2026 at 08:30");
    expect(formatDateTime(at, "UTC")).toBe("15 December 2026 at 23:30");
  });
});
