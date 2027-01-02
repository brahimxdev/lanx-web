import { createFileRoute } from "@tanstack/react-router";
import { ProposalList, proposalListSearch } from "@/features/proposals";

const Proposals = () => {
  const navigate = Route.useNavigate();
  // The router puts refused values back under the validated ones.
  const search = proposalListSearch({ ...Route.useSearch() });
  return (
    <ProposalList
      search={search}
      onSearchChange={(next, { replace }) => void navigate({ search: next, replace })}
    />
  );
};

export const Route = createFileRoute("/_app/proposals/")({
  validateSearch: proposalListSearch,
  component: Proposals,
});
