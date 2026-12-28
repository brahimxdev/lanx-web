import { createFileRoute, useLocation } from "@tanstack/react-router";
import { SignInForm, SignedOutOnly } from "@/features/auth";

const SignIn = () => {
  const { redirectTo } = Route.useSearch();
  const isPasswordChanged = useLocation({
    select: ({ state }) => state.isPasswordChanged === true,
  });
  return (
    <SignedOutOnly redirectTo={redirectTo}>
      <SignInForm redirectTo={redirectTo} isPasswordChanged={isPasswordChanged} />
    </SignedOutOnly>
  );
};

export const Route = createFileRoute("/_auth/sign-in")({
  validateSearch: ({ redirectTo }): { redirectTo?: string } =>
    typeof redirectTo === "string" ? { redirectTo } : {},
  component: SignIn,
});
