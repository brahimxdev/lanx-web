import { expect, it } from "vitest";
import { tokensFor } from "@/shared/api/session/__tests__/support";
import { bannerFor } from "../domain/banner";

it.each([
  [false, "verify-email"],
  [true, null],
])("with emailVerified %s is %s", (emailVerified, banner) => {
  const user = { ...tokensFor("user-1", "token").user, emailVerified };

  expect(bannerFor({ user, browserTimezone: "Africa/Lagos", isDismissed: false })).toBe(banner);
});
