import { Link, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useRef } from "react";
import type { User } from "@/shared/api/session";
import { Button } from "@/shared/ui/button";
import { toast } from "@/shared/ui/toast";
import { useCurrentUser, useUpdateProfile } from "../api";
import { bannerFor } from "../domain/banner";
import { timezoneLabel } from "../domain/timezones";

interface BannerProps {
  readonly label: string;
  readonly text: string;
  readonly children: ReactNode;
}

const Banner = ({ label, text, children }: BannerProps) => (
  <section
    aria-label={label}
    className="bg-status-active rounded-panel flex flex-col gap-x-4 gap-y-1 px-4 pt-4 pb-1 text-sm md:flex-row md:items-center md:justify-between md:py-1"
  >
    <p className="min-w-0 font-medium break-words">{text}</p>
    <div className="flex shrink-0 gap-6">{children}</div>
  </section>
);

const actionClasses =
  "text-status-active-foreground flex h-11 items-center px-0 font-semibold hover:bg-transparent hover:underline";

interface TimezoneBannerProps {
  readonly timezone: string;
  readonly onDismiss: () => void;
}

const TimezoneBanner = ({ timezone, onDismiss }: TimezoneBannerProps) => {
  const update = useUpdateProfile();
  const actions = useRef<HTMLDivElement>(null);
  const label = timezoneLabel(timezone);

  // Takes the focus when the banner goes.
  const pageTitle = () => actions.current?.closest("main")?.querySelector("h1");

  const saveTimezone = async () => {
    const title = pageTitle();
    try {
      await update.mutateAsync({ timezone });
      title?.focus();
      toast.success({ title: `Timezone set to ${label}` });
    } catch {
      toast.error({
        title: "Couldn’t set your timezone",
        description: "Try again, or choose it in Settings.",
      });
    }
  };

  return (
    <Banner label="Set your timezone" text={`Your timezone is set to UTC. Use ${label}?`}>
      <div ref={actions} className="flex gap-6">
        <Button
          variant="ghost"
          disabled={update.isPending}
          focusableWhenDisabled
          onClick={() => void saveTimezone()}
          className={`${actionClasses} data-disabled:pointer-events-none data-disabled:opacity-50`}
        >
          Use it
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            pageTitle()?.focus();
            onDismiss();
          }}
          className={actionClasses}
        >
          Dismiss
        </Button>
      </div>
    </Banner>
  );
};

interface AppBannerProps {
  readonly user: User;
  readonly isDismissed: boolean;
  /** Kept by the caller: the banner is mounted again on each page. */
  readonly onDismiss: () => void;
}

export const AppBanner = ({ user, isDismissed, onDismiss }: AppBannerProps) => {
  useCurrentUser(user);
  const redirectTo = useRouterState({ select: (state) => state.location.href });
  const browserTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  switch (bannerFor({ user, browserTimezone, isDismissed })) {
    case "verify-email":
      return (
        <Banner label="Verify your email" text="Verify your email to send proposals and contracts.">
          <Link to="/verify-email" search={{ redirectTo }} className={actionClasses}>
            Verify email
          </Link>
        </Banner>
      );
    case "set-timezone":
      return <TimezoneBanner timezone={browserTimezone} onDismiss={onDismiss} />;
    case null:
      return null;
  }
};
