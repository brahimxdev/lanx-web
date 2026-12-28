import { Link, useNavigate } from "@tanstack/react-router";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { useRequestReset } from "../api";
import { requestResetSchema } from "../domain/reset-schema";
import { AuthPage } from "./auth-column";

export const ForgotPasswordForm = () => {
  const navigate = useNavigate();
  const requestReset = useRequestReset();
  const apiForm = useApiForm({
    schema: requestResetSchema,
    defaultValues: { email: "" },
    onSubmit: async ({ email }) => {
      await requestReset.mutateAsync(email);
      await navigate({ to: "/reset-password", state: { resetEmail: email } });
    },
  });
  const { register, formState } = apiForm.form;

  return (
    <AuthPage
      focusTitle
      title="Forgot your password?"
      description="We’ll email you a code to choose a new one."
    >
      <form {...apiForm.formProps} className="flex flex-col gap-2">
        <Field label="Email" reserveError={1} error={formState.errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            className="h-12 px-3.5"
            {...register("email")}
          />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton size="large" isPending={apiForm.isPending} className="mt-2">
          Send reset code
        </SubmitButton>
      </form>
      <Link
        to="/sign-in"
        className="text-link -my-3 self-center py-3 text-sm font-semibold hover:underline"
      >
        Back to sign in
      </Link>
    </AuthPage>
  );
};
