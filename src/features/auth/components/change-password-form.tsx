import { type ReactNode, useId } from "react";
import { ApiError } from "@/shared/api/api-error";
import type { User } from "@/shared/api/session";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { Field } from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";
import { toast } from "@/shared/ui/toast";
import { useChangePassword } from "../api";
import { changePasswordSchema } from "../domain/change-password-schema";

const NO_PASSWORD = "You sign in with Google or GitHub, so there is no password to change.";
const WORDS = { AUTH_PASSWORD_NOT_SET: NO_PASSWORD };

const Form = ({ email }: { readonly email: string }) => {
  const change = useChangePassword();
  const apiForm = useApiForm({
    schema: changePasswordSchema,
    defaultValues: { currentPassword: "", newPassword: "" },
    onSubmit: async (passwords) => {
      try {
        await change.mutateAsync(passwords);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "INVALID_CREDENTIALS") throw error;
        form.setError("currentPassword", {
          type: "server",
          message: "This isn’t your current password.",
        });
        return;
      }
      form.reset();
      toast.success({
        title: "Password changed",
        description: "Other devices are signed out.",
      });
    },
  });
  const { form } = apiForm;
  const { errors } = form.formState;

  return (
    <form {...apiForm.formProps} className="flex flex-col gap-6">
      {/* Tells a password manager which account to update. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Field label="Current password" error={errors.currentPassword?.message}>
        <PasswordInput autoComplete="current-password" {...form.register("currentPassword")} />
      </Field>
      <Field
        label="New password"
        description="At least 10 characters."
        error={errors.newPassword?.message}
      >
        <PasswordInput autoComplete="new-password" {...form.register("newPassword")} />
      </Field>
      <FormError form={apiForm} words={WORDS} />
      <SubmitButton isPending={apiForm.isPending} className="sm:self-start">
        Change password
      </SubmitButton>
    </form>
  );
};

export const ChangePasswordForm = ({ user }: { readonly user: User }) => {
  const titleId = useId();
  const section = (description: string, form?: ReactNode) => (
    <section aria-labelledby={titleId} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-lg/7 font-semibold">
          Change password
        </h2>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      {form}
    </section>
  );

  return user.hasPassword
    ? section("Your other devices will be signed out.", <Form email={user.email} />)
    : section(NO_PASSWORD);
};
