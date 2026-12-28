import { createFileRoute } from "@tanstack/react-router";
import { CallbackPage } from "@/features/auth";

interface CallbackSearch {
  readonly error?: string;
  readonly redirectTo?: string;
}

const Callback = () => {
  const { error, redirectTo } = Route.useSearch();
  return <CallbackPage error={error} redirectTo={redirectTo} />;
};

export const Route = createFileRoute("/_auth/auth/callback")({
  // The router parses `error=1` as a number. It is still an error.
  validateSearch: ({ error, redirectTo }): CallbackSearch => ({
    ...(error !== undefined && { error: typeof error === "string" ? error : "unknown" }),
    ...(typeof redirectTo === "string" && { redirectTo }),
  }),
  component: Callback,
});
