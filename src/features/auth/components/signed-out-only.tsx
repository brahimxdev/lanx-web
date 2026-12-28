import { useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect } from "react";
import { session, useSession } from "@/shared/api/session";
import { safeRedirect } from "@/shared/lib/redirect";
import { Button } from "@/shared/ui/button";
import { Spinner } from "@/shared/ui/spinner";
import { AuthPage } from "./auth-column";

interface SignedOutOnlyProps {
  readonly redirectTo: string | undefined;
  readonly children: ReactNode;
}

export const SignedOutOnly = ({ redirectTo, children }: SignedOutOnlyProps) => {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    void session.load();
  }, []);

  useEffect(() => {
    if (status === "signed-in") router.history.replace(safeRedirect(redirectTo));
  }, [status, redirectTo, router]);

  switch (status) {
    case "loading":
      return <Spinner />;
    case "unavailable":
      return (
        <AuthPage
          title="Can’t reach Lanx"
          description="You may be offline, or Lanx may be having a problem. Try again in a moment."
        >
          <Button size="large" onClick={() => void session.load()}>
            Retry
          </Button>
        </AuthPage>
      );
    case "signed-in":
      return null;
    case "signed-out":
      return children;
  }
};
