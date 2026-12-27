import { createFileRoute } from "@tanstack/react-router";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";

const Home = () => (
  <>
    <PageHeader title="Home" />
    <EmptyState title="Nothing here yet">
      Your proposals, contracts and projects will show up here.
    </EmptyState>
  </>
);

export const Route = createFileRoute("/_app/")({ component: Home });
