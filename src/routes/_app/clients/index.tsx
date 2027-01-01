import { createFileRoute } from "@tanstack/react-router";
import { ClientList, clientListSearch } from "@/features/clients";

const Clients = () => {
  const navigate = Route.useNavigate();
  // The router puts refused values back under the validated ones.
  const search = clientListSearch({ ...Route.useSearch() });
  return (
    <ClientList
      search={search}
      onSearchChange={(next, { replace }) => void navigate({ search: next, replace })}
    />
  );
};

export const Route = createFileRoute("/_app/clients/")({
  validateSearch: clientListSearch,
  component: Clients,
});
