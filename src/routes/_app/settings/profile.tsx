import { createFileRoute } from "@tanstack/react-router";
import { ProfileForm } from "@/features/users";
import { useSession } from "@/shared/api/session";

const Profile = () => {
  const state = useSession();
  return state.status === "signed-in" ? <ProfileForm user={state.user} /> : null;
};

export const Route = createFileRoute("/_app/settings/profile")({ component: Profile });
