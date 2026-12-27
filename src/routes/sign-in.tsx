import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { session, useSession } from "@/shared/api/session";
import { safeRedirect } from "@/shared/lib/redirect";
import { MessagePage } from "@/shared/ui/message-page";

const SignIn = () => {
  const { redirectTo } = Route.useSearch();
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => {
    void session.load();
  }, []);

  useEffect(() => {
    if (status === "signed-in") router.history.replace(safeRedirect(redirectTo));
  }, [status, redirectTo, router]);

  if (status === "signed-in") return null;
  return (
    <MessagePage title="Sign in">
      <p>Signing in isn’t available yet.</p>
    </MessagePage>
  );
};

export const Route = createFileRoute("/sign-in")({
  validateSearch: ({ redirectTo }): { redirectTo?: string } =>
    typeof redirectTo === "string" ? { redirectTo } : {},
  component: SignIn,
});
