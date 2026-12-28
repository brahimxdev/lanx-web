import type { User } from "@/shared/api/session";

export type Banner = "verify-email" | "set-timezone" | null;

interface BannerOptions {
  readonly user: User;
  readonly browserTimezone: string | null;
  readonly isDismissed: boolean;
}

const UTC_NAMES = /^(Etc\/)?(UTC|UCT|GMT|Universal|Zulu)$/;

export const bannerFor = ({ user, browserTimezone, isDismissed }: BannerOptions): Banner => {
  if (!user.emailVerified) return "verify-email";
  const isBetterKnown = Boolean(browserTimezone) && !UTC_NAMES.test(browserTimezone ?? "");
  return user.timezone === "UTC" && isBetterKnown && !isDismissed ? "set-timezone" : null;
};
