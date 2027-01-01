import { QueryClientProvider } from "@tanstack/react-query";
import { Outlet, createFileRoute } from "@tanstack/react-router";
import { House, Users } from "lucide-react";
import { type ComponentProps, useEffect, useState } from "react";
import { AppBanner, useBusinessProfile } from "@/features/users";
import { queryClient, session, useSession } from "@/shared/api/session";
import { AppShell, type NavItem, ShellFrame } from "@/shared/shell";
import { SignInRedirect } from "@/shared/shell/sign-in-redirect";
import { Button } from "@/shared/ui/button";
import { MessagePage } from "@/shared/ui/message-page";
import { Spinner } from "@/shared/ui/spinner";

const NAV: readonly NavItem[] = [
  { to: "/", label: "Home", icon: House },
  { to: "/clients", label: "Clients", icon: Users },
];

const Shell = (props: Omit<ComponentProps<typeof AppShell>, "businessName">) => {
  const { data } = useBusinessProfile();
  return <AppShell {...props} businessName={data?.businessName} />;
};

const SignedInLayout = () => {
  const state = useSession();
  const [bannerDismissedBy, setBannerDismissedBy] = useState<string | null>(null);
  useEffect(() => {
    void session.load();
  }, []);

  switch (state.status) {
    case "loading":
      return (
        <ShellFrame>
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        </ShellFrame>
      );
    case "signed-out":
      return <SignInRedirect />;
    case "unavailable":
      return (
        <MessagePage
          title="Can’t reach Lanx"
          action={<Button onClick={() => void session.load()}>Retry</Button>}
        >
          <p>You may be offline, or Lanx may be having a problem. Try again in a moment.</p>
        </MessagePage>
      );
    case "signed-in":
      return (
        <QueryClientProvider client={queryClient}>
          <Shell
            key={state.user.id}
            user={state.user}
            nav={NAV}
            settingsTo="/settings"
            banner={
              <AppBanner
                user={state.user}
                isDismissed={bannerDismissedBy === state.user.id}
                onDismiss={() => setBannerDismissedBy(state.user.id)}
              />
            }
          >
            <Outlet />
          </Shell>
        </QueryClientProvider>
      );
  }
};

export const Route = createFileRoute("/_app")({ component: SignedInLayout });
