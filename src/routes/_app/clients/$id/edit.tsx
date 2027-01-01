import { createFileRoute } from "@tanstack/react-router";
import { EditClient } from "@/features/clients";

const EditRoute = () => {
  const { id } = Route.useParams();
  return <EditClient key={id} id={id} />;
};

export const Route = createFileRoute("/_app/clients/$id/edit")({ component: EditRoute });
