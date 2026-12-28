import { createFileRoute } from "@tanstack/react-router";
import { ChangePasswordForm, DeviceList } from "@/features/auth";
import { useSession } from "@/shared/api/session";

const Security = () => {
  const state = useSession();
  return state.status === "signed-in" ? (
    <>
      <ChangePasswordForm user={state.user} />
      <DeviceList timezone={state.user.timezone} />
    </>
  ) : null;
};

export const Route = createFileRoute("/_app/settings/security")({ component: Security });
