import { expect, it } from "vitest";
import { tokensFor } from "@/shared/api/session/__tests__/support";
import { bannerFor } from "../domain/banner";

it.each([
  [{ emailVerified: false, timezone: "Africa/Lagos" }, "Africa/Lagos", false, "verify-email"],
  [{ emailVerified: false, timezone: "UTC" }, "Africa/Lagos", false, "verify-email"],
  [{ emailVerified: true, timezone: "UTC" }, "Africa/Lagos", false, "set-timezone"],
  [{ emailVerified: true, timezone: "UTC" }, "Africa/Lagos", true, null],
  [{ emailVerified: true, timezone: "UTC" }, "UTC", false, null],
  [{ emailVerified: true, timezone: "UTC" }, "Etc/UTC", false, null],
  [{ emailVerified: true, timezone: "UTC" }, "", false, null],
  [{ emailVerified: true, timezone: "UTC" }, null, false, null],
  [{ emailVerified: true, timezone: "Europe/Paris" }, "Africa/Lagos", false, null],
])("%j in a browser in %j, dismissed %j, is %j", (fields, browserTimezone, isDismissed, banner) => {
  const user = { ...tokensFor("user-1", "token").user, ...fields };

  expect(bannerFor({ user, browserTimezone, isDismissed })).toBe(banner);
});
