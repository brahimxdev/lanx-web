import type { ReactNode } from "react";
import { ApiError, NetworkError } from "@/shared/api/api-error";
import { formatWait } from "@/shared/lib/wait-time";

export const messageOf = (error: unknown): string => {
  if (error instanceof ApiError && error.status === 429) {
    return error.retryAfterSeconds === null
      ? "Too many attempts. Try again later."
      : `Too many attempts. Try again in ${formatWait(error.retryAfterSeconds)}.`;
  }
  if (error instanceof NetworkError || (error instanceof ApiError && error.status === 503)) {
    return "Can’t reach Lanx. Try again in a moment.";
  }
  return "Something went wrong.";
};

export const RequestId = ({ error }: { readonly error: unknown }) =>
  error instanceof ApiError && error.requestId !== null ? (
    <p className="text-muted-foreground text-sm break-words">Request ID: {error.requestId}</p>
  ) : null;

interface ErrorMessageProps {
  readonly error: unknown;
  readonly message?: ReactNode;
  readonly action?: ReactNode;
}

export const ErrorMessage = ({ error, message, action }: ErrorMessageProps) => (
  <div
    role="alert"
    className="bg-status-danger rounded-panel flex flex-col items-start gap-4 px-4 py-4"
  >
    <div className="flex flex-col gap-1">
      <p className="text-status-danger-foreground font-semibold">{message ?? messageOf(error)}</p>
      <RequestId error={error} />
    </div>
    {action}
  </div>
);
