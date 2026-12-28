import { createFileRoute, useLocation } from "@tanstack/react-router";
import { ResetPasswordPage } from "@/features/auth";

const ResetPassword = () => {
  const { token } = Route.useSearch();
  const email = useLocation({ select: ({ state }) => state.resetEmail });
  return <ResetPasswordPage token={token} email={email} />;
};

export const Route = createFileRoute("/_auth/reset-password")({
  // The router parses a token of digits as a number.
  validateSearch: ({ token }): { token?: string } =>
    token === undefined ? {} : { token: typeof token === "string" ? token : JSON.stringify(token) },
  component: ResetPassword,
});
