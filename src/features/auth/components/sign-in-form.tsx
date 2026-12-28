import { Link } from "@tanstack/react-router";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { useSignIn } from "../api";
import { credentialsSchema } from "../domain/credentials-schema";
import { AuthPage } from "./auth-column";
import { ProviderButtons } from "./provider-buttons";

const WORDS = {
  INVALID_CREDENTIALS: "That email and password don’t match. Try again, or reset your password.",
};

interface SignInFormProps {
  readonly redirectTo: string | undefined;
  readonly isPasswordChanged?: boolean;
}

export const SignInForm = ({ redirectTo, isPasswordChanged = false }: SignInFormProps) => {
  const signIn = useSignIn();
  const apiForm = useApiForm({
    schema: credentialsSchema,
    defaultValues: { email: "", password: "" },
    onSubmit: (credentials) => signIn.mutateAsync(credentials),
  });
  const { register, formState } = apiForm.form;

  return (
    <AuthPage
      title="Sign in"
      description="Pick up where you left off."
      {...(isPasswordChanged && {
        focusTitle: true,
        description: "Your password is changed. Sign in with the new one.",
      })}
    >
      <ProviderButtons redirectTo={redirectTo} />
      <form {...apiForm.formProps} className="flex flex-col gap-2">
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
          error={formState.errors.password?.message}
          action={
            <Link
              to="/forgot-password"
              className="text-link block py-3 text-sm font-semibold hover:underline"
            >
              Forgot password?
            </Link>
          }
        >
          <PasswordInput
            autoComplete="current-password"
            className="h-12 pl-3.5"
            {...register("password")}
          />
        </Field>
        <FormError form={apiForm} words={WORDS} />
        <SubmitButton size="large" isPending={apiForm.isPending} className="mt-2">
          Sign in
        </SubmitButton>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        New to Lanx?{" "}
        <Link
          to="/sign-up"
          search={redirectTo === undefined ? {} : { redirectTo }}
          className="text-link -my-3 inline-block py-3 font-semibold hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthPage>
  );
};
