import { createFileRoute } from "@tanstack/react-router";
import { SignInForm, SignedOutOnly } from "@/features/auth";

const SignIn = () => {
  const { redirectTo } = Route.useSearch();
  return (
    <SignedOutOnly redirectTo={redirectTo}>
      <SignInForm redirectTo={redirectTo} />
    </SignedOutOnly>
  );
};

export const Route = createFileRoute("/_auth/sign-in")({
  validateSearch: ({ redirectTo }): { redirectTo?: string } =>
    typeof redirectTo === "string" ? { redirectTo } : {},
  component: SignIn,
});
