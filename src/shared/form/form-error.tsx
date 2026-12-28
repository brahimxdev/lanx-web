import type { ReactNode } from "react";
import { ApiError, NetworkError } from "@/shared/api/api-error";
import { formatWait } from "@/shared/lib/wait-time";
import { ErrorMessage } from "@/shared/ui/error-message";
import type { ApiForm } from "./use-api-form";

type Words = Readonly<Record<string, ReactNode>>;

const wordsFor = (error: unknown, words: Words): ReactNode => {
  if (error instanceof ApiError) {
    const own = words[error.code];
    if (own !== undefined) return own;
    if (error.status === 429) {
      return error.retryAfterSeconds === null
        ? "Too many attempts. Try again later."
        : `Too many attempts. Try again in ${formatWait(error.retryAfterSeconds)}.`;
    }
  }
  if (error instanceof NetworkError || (error instanceof ApiError && error.status === 503)) {
    return "Can’t reach Lanx. Try again in a moment.";
  }
  return "Something went wrong.";
};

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
      <ErrorMessage error={formError} message={wordsFor(formError, words)} />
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
