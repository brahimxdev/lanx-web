import type { ReactNode } from "react";
import { ApiError } from "@/shared/api/api-error";
import { ErrorMessage } from "@/shared/ui/error-message";
import type { ApiForm } from "./use-api-form";

type Words = Readonly<Record<string, ReactNode>>;

interface FormErrorProps {
  readonly form: Pick<ApiForm, "formError" | "unplacedErrors" | "hasSummary">;
  /** What to say for an error code, when the usual words don't fit. */
  readonly words?: Words;
}

export const FormError = ({
  form: { formError, unplacedErrors, hasSummary },
  words = {},
}: FormErrorProps) => {
  if (unplacedErrors.length === 0) {
    return formError === null ? null : (
      <ErrorMessage
        error={formError}
        message={formError instanceof ApiError ? words[formError.code] : undefined}
      />
    );
  }
  return hasSummary ? null : (
    <ErrorMessage
      error={formError}
      message={unplacedErrors.map(({ path, message }) => (
        <span key={`${path} ${message}`} className="block">
          {message}
        </span>
      ))}
    />
  );
};
