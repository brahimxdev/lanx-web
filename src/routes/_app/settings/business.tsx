import { createFileRoute } from "@tanstack/react-router";
import { BusinessForm } from "@/features/users";

interface BusinessSearch {
  readonly setup?: boolean;
  readonly redirectTo?: string;
}

const Business = () => {
  const { setup = false, redirectTo } = Route.useSearch();
  return <BusinessForm isSetup={setup} redirectTo={redirectTo} />;
};

export const Route = createFileRoute("/_app/settings/business")({
  validateSearch: ({ setup, redirectTo }): BusinessSearch => ({
    ...(setup !== undefined && { setup: true }),
    ...(typeof redirectTo === "string" && { redirectTo }),
  }),
  component: Business,
});
