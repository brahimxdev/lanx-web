import type { User } from "@/shared/api/session";

export type Banner = "verify-email" | "set-timezone" | null;

interface BannerOptions {
  readonly user: User;
  readonly browserTimezone: string | null;
  readonly isDismissed: boolean;
}

export const bannerFor = ({ user }: BannerOptions): Banner =>
  user.emailVerified ? null : "verify-email";
