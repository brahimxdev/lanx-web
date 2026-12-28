import { Link, useRouterState } from "@tanstack/react-router";
import type { User } from "@/shared/api/session";
import { useCurrentUser } from "../api";
import { bannerFor } from "../domain/banner";

export const AppBanner = ({ user }: { readonly user: User }) => {
  useCurrentUser(user);
  const redirectTo = useRouterState({ select: (state) => state.location.href });
  const banner = bannerFor({
    user,
    browserTimezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    isDismissed: false,
  });
  if (banner !== "verify-email") return null;

  return (
    <section
      aria-label="Verify your email"
      className="bg-status-active rounded-panel flex flex-col gap-x-4 gap-y-1 px-4 pt-4 pb-1 text-sm md:flex-row md:items-center md:justify-between md:py-1"
    >
      <p className="font-medium">Verify your email to send proposals and contracts.</p>
      <Link
        to="/verify-email"
        search={{ redirectTo }}
        className="text-status-active-foreground flex h-11 shrink-0 items-center self-start font-semibold hover:underline"
      >
        Verify email
      </Link>
    </section>
  );
};
