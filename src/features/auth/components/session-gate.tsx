import { type ReactNode, useEffect } from "react";
import { type User, session, useSession } from "@/shared/api/session";
import { Button } from "@/shared/ui/button";
import { Spinner } from "@/shared/ui/spinner";
import { AuthPage } from "./auth-column";

interface SessionGateProps {
  readonly signedIn: (user: User) => ReactNode;
  readonly signedOut: ReactNode;
}

export const SessionGate = ({ signedIn, signedOut }: SessionGateProps) => {
  const state = useSession();

  useEffect(() => {
    void session.load();
  }, []);

  switch (state.status) {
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
      return signedIn(state.user);
    case "signed-out":
      return signedOut;
  }
};
