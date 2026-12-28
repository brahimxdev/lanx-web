import { createFileRoute } from "@tanstack/react-router";
import { VerifyEmailPage } from "@/features/auth";

interface VerifyEmailSearch {
  readonly token?: string;
  readonly setup?: boolean;
  readonly redirectTo?: string;
}

const VerifyEmail = () => {
  const { token, setup = false, redirectTo } = Route.useSearch();
  return <VerifyEmailPage token={token} isSetup={setup} redirectTo={redirectTo} />;
};

export const Route = createFileRoute("/_auth/verify-email")({
  // The router parses a token of digits as a number.
  validateSearch: ({ token, setup, redirectTo }): VerifyEmailSearch => ({
    ...(token !== undefined && {
      token: typeof token === "string" ? token : JSON.stringify(token),
    }),
    ...(setup !== undefined && { setup: true }),
    ...(typeof redirectTo === "string" && { redirectTo }),
  }),
  component: VerifyEmail,
});
