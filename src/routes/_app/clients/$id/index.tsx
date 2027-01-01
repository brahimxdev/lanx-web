import { createFileRoute } from "@tanstack/react-router";
import { ClientPage } from "@/features/clients";
import { useSession } from "@/shared/api/session";

const ClientRoute = () => {
  const { id } = Route.useParams();
  const state = useSession();
  return state.status === "signed-in" ? (
    <ClientPage key={id} id={id} timezone={state.user.timezone} />
  ) : null;
};

export const Route = createFileRoute("/_app/clients/$id/")({ component: ClientRoute });
