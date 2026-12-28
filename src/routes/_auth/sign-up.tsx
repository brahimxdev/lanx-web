import { createFileRoute } from "@tanstack/react-router";
import { SignUpPage } from "@/features/auth";

const SignUp = () => {
  const { redirectTo } = Route.useSearch();
  return <SignUpPage redirectTo={redirectTo} />;
};

export const Route = createFileRoute("/_auth/sign-up")({
  validateSearch: ({ redirectTo }): { redirectTo?: string } =>
    typeof redirectTo === "string" ? { redirectTo } : {},
  component: SignUp,
});
