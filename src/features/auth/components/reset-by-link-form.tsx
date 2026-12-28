import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ApiError } from "@/shared/api/api-error";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { Field } from "@/shared/ui/field";
import { PasswordInput } from "@/shared/ui/password-input";
import { useResetByLink } from "../api";
import { resetByLinkSchema } from "../domain/reset-schema";
import { AuthPage } from "./auth-column";
import { InvalidLink } from "./invalid-link";

// A link cut short by an email app fails validation.
const isLinkRefused = (error: unknown): boolean =>
  error instanceof ApiError &&
  (error.code === "AUTH_LINK_INVALID" ||
    (error.code === "VALIDATION_FAILED" && error.fieldErrors.some(({ path }) => path === "token")));

export const ResetByLinkForm = ({ token }: { readonly token: string }) => {
  const navigate = useNavigate();
  const reset = useResetByLink();
  const [isRefused, setIsRefused] = useState(false);
  const apiForm = useApiForm({
    schema: resetByLinkSchema,
    defaultValues: { password: "" },
    onSubmit: async ({ password }) => {
      void navigate({ to: "/reset-password", replace: true });
      try {
        await reset.mutateAsync({ token, password });
      } catch (error) {
        if (!isLinkRefused(error)) throw error;
        setIsRefused(true);
        return;
      }
      await navigate({ to: "/sign-in", state: { isPasswordChanged: true }, replace: true });
    },
  });
  const { register, formState } = apiForm.form;

  if (isRefused) {
    return (
      <InvalidLink>
        <Link to="/forgot-password" className={cn(buttonVariants({ size: "large" }))}>
          Ask for a new one
        </Link>
      </InvalidLink>
    );
  }

  return (
    <AuthPage title="Choose a new password" description="This signs you out on every device.">
      <form {...apiForm.formProps} className="flex flex-col gap-2">
        <Field
          label="New password"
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
          Set new password
        </SubmitButton>
      </form>
    </AuthPage>
  );
};
