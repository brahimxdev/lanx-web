import { Link, Navigate } from "@tanstack/react-router";
import { useState } from "react";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { useSignIn, useSignUp } from "../api";
import { setupSearch } from "../domain/setup-search";
import { signUpSchema } from "../domain/sign-up-schema";
import { AuthPage } from "./auth-column";
import { CheckEmail } from "./check-email";
import { ProviderButtons } from "./provider-buttons";
import { SignedOutOnly } from "./signed-out-only";

interface SignUpFormProps {
  readonly redirectTo: string | undefined;
  readonly onCreated: () => void;
  readonly onSignInFailed: (error: unknown) => void;
}

const SignUpForm = ({ redirectTo, onCreated, onSignInFailed }: SignUpFormProps) => {
  const signUp = useSignUp();
  const signIn = useSignIn();
  const apiForm = useApiForm({
    schema: signUpSchema,
    defaultValues: { firstName: "", lastName: "", email: "", password: "" },
    onSubmit: async (details) => {
      await signUp.mutateAsync(details);
      onCreated();
      try {
        await signIn.mutateAsync({ email: details.email, password: details.password });
      } catch (error) {
        onSignInFailed(error);
      }
    },
  });
  const { register, formState } = apiForm.form;

  return (
    <AuthPage title="Create an account">
      <ProviderButtons redirectTo={redirectTo} />
      <form {...apiForm.formProps} className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" reserveError={1} error={formState.errors.firstName?.message}>
            <Input autoComplete="given-name" className="h-12 px-3.5" {...register("firstName")} />
          </Field>
          <Field
            label="Last name (optional)"
            reserveError={1}
            error={formState.errors.lastName?.message}
          >
            <Input autoComplete="family-name" className="h-12 px-3.5" {...register("lastName")} />
          </Field>
        </div>
        <Field label="Email" reserveError={1} error={formState.errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            className="h-12 px-3.5"
            {...register("email")}
          />
        </Field>
        <Field
          label="Password"
          reserveError={1}
          description="At least 10 characters."
          error={formState.errors.password?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            className="h-12 pl-3.5"
            {...register("password")}
          />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton size="large" isPending={apiForm.isPending} className="mt-2">
          Create account
        </SubmitButton>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        Already have an account?{" "}
        <Link
          to="/sign-in"
          search={redirectTo === undefined ? {} : { redirectTo }}
          className="text-link -my-3 inline-block py-3 font-semibold hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthPage>
  );
};

export const SignUpPage = ({ redirectTo }: { readonly redirectTo: string | undefined }) => {
  const [isCreated, setIsCreated] = useState(false);
  const [signInFailure, setSignInFailure] = useState<{ readonly error: unknown } | null>(null);

  return (
    <SignedOutOnly
      redirectTo={redirectTo}
      {...(isCreated && {
        whenSignedIn: <Navigate to="/verify-email" search={setupSearch(redirectTo)} replace />,
      })}
    >
      {signInFailure === null ? (
        <SignUpForm
          redirectTo={redirectTo}
          onCreated={() => setIsCreated(true)}
          onSignInFailed={(error) => setSignInFailure({ error })}
        />
      ) : (
        <CheckEmail signInError={signInFailure.error} redirectTo={redirectTo} />
      )}
    </SignedOutOnly>
  );
};
