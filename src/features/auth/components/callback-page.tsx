import { Link } from "@tanstack/react-router";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { oidcErrorMessage } from "../domain/oidc-error";
import { AuthPage } from "./auth-column";
import { SignedOutOnly } from "./signed-out-only";

interface CallbackPageProps {
  readonly error: string | undefined;
  readonly redirectTo: string | undefined;
}

const ProviderError = ({ error = "", redirectTo }: Partial<CallbackPageProps>) => (
  <AuthPage title="Couldn’t sign you in" description={oidcErrorMessage(error)}>
    <Link
      to="/sign-in"
      search={redirectTo === undefined ? {} : { redirectTo }}
      className={cn(buttonVariants({ size: "large" }))}
    >
      Back to sign in
    </Link>
  </AuthPage>
);

export const CallbackPage = ({ error, redirectTo }: CallbackPageProps) =>
  error === undefined ? (
    <SignedOutOnly redirectTo={redirectTo}>
      <ProviderError redirectTo={redirectTo} />
    </SignedOutOnly>
  ) : (
    <ProviderError error={error} redirectTo={redirectTo} />
  );
