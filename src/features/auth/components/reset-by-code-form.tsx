import { useNavigate } from "@tanstack/react-router";
import { Controller } from "react-hook-form";
import { ApiError } from "@/shared/api/api-error";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { CodeInput } from "@/shared/ui/code-input";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { PasswordInput } from "@/shared/ui/password-input";
import { useRequestReset, useResetByCode } from "../api";
import { WRONG_CODE } from "../domain/code-schema";
import { emailSchema } from "../domain/credentials-schema";
import { resetByCodeSchema } from "../domain/reset-schema";
import { AuthPage } from "./auth-column";
import { ResendButton, ResendStatus, useCountdown } from "./resend-code";

export const ResetByCodeForm = ({ email }: { readonly email: string | undefined }) => {
  const navigate = useNavigate();
  const reset = useResetByCode();
  const resend = useRequestReset();
  const { secondsLeft, start } = useCountdown();
  const apiForm = useApiForm({
    schema: resetByCodeSchema,
    defaultValues: { email: email ?? "", code: "", password: "" },
    onSubmit: async (details) => {
      try {
        await reset.mutateAsync(details);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "AUTH_CODE_INVALID") throw error;
        apiForm.form.setValue("code", "");
        apiForm.form.setError("code", { type: "server", message: WRONG_CODE });
        return;
      }
      await navigate({ to: "/sign-in", state: { isPasswordChanged: true }, replace: true });
    },
  });
  const { form } = apiForm;
  const { errors } = form.formState;

  const sendNewCode = async () => {
    if (!(await form.trigger("email", { shouldFocus: true }))) return;
    resend.mutate(emailSchema.parse(form.getValues("email")), {
      onSuccess: () => {
        start();
        form.setValue("code", "");
        form.clearErrors("code");
      },
    });
  };

  return (
    <AuthPage
      focusTitle
      title="Choose a new password"
      description="If an account with a password uses this email, a code is on its way. Google and GitHub accounts have no password here."
    >
      <form {...apiForm.formProps} className="flex flex-col gap-2">
        <Field label="Email" reserveError={1} error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            className="h-12 px-3.5"
            {...form.register("email")}
          />
        </Field>
        <div className="flex flex-col">
          <Field
            label="Code"
            reserveError={2}
            error={errors.code?.message}
            action={
              <ResendButton
                isPending={resend.isPending}
                secondsLeft={secondsLeft}
                onClick={() => void sendNewCode()}
              />
            }
          >
            <Controller
              control={form.control}
              name="code"
              render={({ field: { value, name, ref, onBlur } }) => (
                <CodeInput
                  ref={ref}
                  name={name}
                  value={value}
                  onBlur={onBlur}
                  // The field's own onChange would call a half-typed code wrong.
                  onChange={(code) => {
                    form.setValue("code", code);
                    form.clearErrors("code");
                  }}
                />
              )}
            />
          </Field>
          <ResendStatus resend={resend} className="pt-2" />
        </div>
        <Field
          label="New password"
          reserveError={1}
          description="At least 10 characters."
          error={errors.password?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            className="h-12 pl-3.5"
            {...form.register("password")}
          />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton size="large" isPending={apiForm.isPending} className="mt-2">
          Set new password
        </SubmitButton>
      </form>
    </AuthPage>
  );
};
