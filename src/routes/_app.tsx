import { QueryClientProvider } from "@tanstack/react-query";
import { Navigate, Outlet, createFileRoute, useRouter } from "@tanstack/react-router";
import { House } from "lucide-react";
import { useEffect, useState } from "react";
import { queryClient, session, useSession } from "@/shared/api/session";
import { AppShell, type NavItem, ShellFrame } from "@/shared/shell";
import { Button } from "@/shared/ui/button";
import { MessagePage } from "@/shared/ui/message-page";
import { Spinner } from "@/shared/ui/spinner";

const NAV: readonly NavItem[] = [{ to: "/", label: "Home", icon: House }];

const SignInRedirect = () => {
  const router = useRouter();
  const [redirectTo] = useState(() => router.state.location.href);
  return <Navigate to="/sign-in" search={{ redirectTo }} replace />;
};

const SignedInLayout = () => {
  const state = useSession();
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
          <AppShell key={state.user.id} user={state.user} nav={NAV}>
            <Outlet />
          </AppShell>
        </QueryClientProvider>
      );
  }
};

export const Route = createFileRoute("/_app")({ component: SignedInLayout });
