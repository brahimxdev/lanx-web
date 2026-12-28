import { Link, useNavigate } from "@tanstack/react-router";
import { ApiError } from "@/shared/api/api-error";
import { useSession } from "@/shared/api/session";
import { FormError } from "@/shared/form/form-error";
import { cn } from "@/shared/lib/cn";
import { Button, buttonVariants } from "@/shared/ui/button";
import { useVerifyLink } from "../api";
import { AuthPage } from "./auth-column";
import { ContinueTo } from "./continue-to";

// A link cut short by an email app fails validation.
const INVALID_LINK_CODES: readonly string[] = ["AUTH_LINK_INVALID", "VALIDATION_FAILED"];

interface VerifyLinkProps {
  readonly token: string;
  readonly redirectTo: string | undefined;
  readonly onGetNewCode: () => void;
}

export const VerifyLink = ({ token, redirectTo, onGetNewCode }: VerifyLinkProps) => {
  const { status } = useSession();
  const navigate = useNavigate();
  const verify = useVerifyLink();
  const search = redirectTo === undefined ? {} : { redirectTo };

  if (verify.isSuccess) {
    return status === "signed-in" ? (
      <ContinueTo redirectTo={redirectTo} />
    ) : (
      <AuthPage focusTitle title="Your email is verified" description="Sign in to continue.">
        <Link to="/sign-in" search={search} className={cn(buttonVariants({ size: "large" }))}>
          Sign in
        </Link>
      </AuthPage>
    );
  }

  if (verify.error instanceof ApiError && INVALID_LINK_CODES.includes(verify.error.code)) {
    return (
      <AuthPage
        focusTitle
        title="This link is no longer valid"
        description="It may have been used already, or replaced by a newer one."
      >
        <Button size="large" onClick={onGetNewCode}>
          Get a new code
        </Button>
      </AuthPage>
    );
  }

  const submit = () => {
    void navigate({ to: "/verify-email", search, replace: true });
    verify.mutate(token);
  };

  return (
    <AuthPage
      title="Verify your email"
      description="One press, and you can send proposals and contracts."
    >
      <div className="flex flex-col gap-6">
        {verify.isError && (
          <FormError form={{ formError: verify.error, unplacedErrors: [], hasSummary: false }} />
        )}
        <Button
          size="large"
          disabled={verify.isPending}
          focusableWhenDisabled
          aria-busy={verify.isPending}
          onClick={submit}
          className="data-disabled:pointer-events-none data-disabled:opacity-50"
        >
          Verify my email
        </Button>
      </div>
    </AuthPage>
  );
};
