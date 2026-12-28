import type { ReactNode } from "react";
import { ContinueTo } from "./continue-to";
import { SessionGate } from "./session-gate";

interface SignedOutOnlyProps {
  readonly redirectTo: string | undefined;
  /** What to show once signed in, instead of going to `redirectTo`. */
  readonly whenSignedIn?: ReactNode;
  readonly children: ReactNode;
}

export const SignedOutOnly = ({
  redirectTo,
  whenSignedIn = <ContinueTo redirectTo={redirectTo} />,
  children,
}: SignedOutOnlyProps) => <SessionGate signedIn={() => whenSignedIn} signedOut={children} />;
