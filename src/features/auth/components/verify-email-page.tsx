import { useState } from "react";
import { SignInRedirect } from "@/shared/shell/sign-in-redirect";
import { SessionGate } from "./session-gate";
import { VerifyCodeForm } from "./verify-code-form";
import { VerifyLink } from "./verify-link";

interface VerifyEmailPageProps {
  readonly token: string | undefined;
  readonly redirectTo: string | undefined;
}

export const VerifyEmailPage = ({ token, redirectTo }: VerifyEmailPageProps) => {
  // Kept here, because it leaves the address once it is sent.
  const [linkToken, setLinkToken] = useState(token);

  return linkToken === undefined ? (
    <SessionGate
      signedIn={(user) => <VerifyCodeForm user={user} redirectTo={redirectTo} />}
      signedOut={<SignInRedirect />}
    />
  ) : (
    <VerifyLink
      token={linkToken}
      redirectTo={redirectTo}
      onGetNewCode={() => setLinkToken(undefined)}
    />
  );
};
