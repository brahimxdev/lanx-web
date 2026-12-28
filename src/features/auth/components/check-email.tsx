import { Link, useRouter } from "@tanstack/react-router";
import { ApiError } from "@/shared/api/api-error";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { setupSearch } from "../domain/setup-search";
import { AuthPage } from "./auth-column";

interface CheckEmailProps {
  readonly signInError: unknown;
  readonly redirectTo: string | undefined;
}

/** After a sign-up whose sign-in failed. It must not say whether the email had an account. */
export const CheckEmail = ({ signInError, redirectTo }: CheckEmailProps) => {
  const router = useRouter();
  const nextStep = router.buildLocation({ to: "/verify-email", search: setupSearch(redirectTo) });
  const isRefused = signInError instanceof ApiError && signInError.code === "INVALID_CREDENTIALS";

  return (
    <AuthPage
      focusTitle
      title={isRefused ? "Check your email to continue" : "Your account is ready"}
      description={
        isRefused ? "We’ve sent you an email with what to do next." : "Sign in to continue."
      }
    >
      <Link
        to="/sign-in"
        search={{ redirectTo: nextStep.href }}
        className={cn(buttonVariants({ size: "large" }))}
      >
        Sign in
      </Link>
    </AuthPage>
  );
};
