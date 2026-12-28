import { useRouter } from "@tanstack/react-router";
import { Controller } from "react-hook-form";
import { z } from "zod/mini";
import { useCurrentUser } from "@/features/users";
import { ApiError } from "@/shared/api/api-error";
import type { User } from "@/shared/api/session";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { safeRedirect } from "@/shared/lib/redirect";
import { Button } from "@/shared/ui/button";
import { CodeInput } from "@/shared/ui/code-input";
import { Field } from "@/shared/ui/field";
import { useVerifyCode } from "../api";
import { codeSchema } from "../domain/code-schema";
import { AuthPage } from "./auth-column";
import { ContinueTo } from "./continue-to";
import { ResendCode } from "./resend-code";

const WRONG_CODE =
  "This code is wrong or has expired. Check the latest email, or ask for a new code.";
const schema = z.object({ code: codeSchema });

interface VerifyCodeFormProps {
  readonly user: User;
  readonly redirectTo: string | undefined;
}

const CodeForm = ({ user, redirectTo }: VerifyCodeFormProps) => {
  const router = useRouter();
  const verify = useVerifyCode();
  const apiForm = useApiForm({
    schema,
    defaultValues: { code: "" },
    onSubmit: async ({ code }) => {
      try {
        await verify.mutateAsync(code);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "AUTH_CODE_INVALID") throw error;
        apiForm.form.setValue("code", "");
        apiForm.form.setError("code", { type: "server", message: WRONG_CODE });
      }
    },
  });
  const { form } = apiForm;

  return (
    <AuthPage
      focusTitle
      title="Verify your email"
      description={`Enter the 6-digit code we sent to ${user.email}. It works for 15 minutes.`}
    >
      <form {...apiForm.formProps} className="flex flex-col gap-6">
        <Field label="Code" error={form.formState.errors.code?.message}>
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
                onComplete={apiForm.submit}
              />
            )}
          />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton size="large" isPending={apiForm.isPending}>
          Verify email
        </SubmitButton>
      </form>
      <ResendCode>
        <Button
          variant="ghost"
          onClick={() => router.history.push(safeRedirect(redirectTo))}
          className="text-muted-foreground px-0 hover:bg-transparent hover:underline"
        >
          Skip for now
        </Button>
      </ResendCode>
    </AuthPage>
  );
};

export const VerifyCodeForm = ({ user, redirectTo }: VerifyCodeFormProps) => {
  useCurrentUser(user);
  return user.emailVerified ? (
    <ContinueTo redirectTo={redirectTo} />
  ) : (
    <CodeForm user={user} redirectTo={redirectTo} />
  );
};
