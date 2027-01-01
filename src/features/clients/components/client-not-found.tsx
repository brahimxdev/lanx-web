import { Link } from "@tanstack/react-router";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";

export const ClientNotFound = () => (
  <>
    <PageHeader
      title="Client not found"
      description="The link may be wrong, or the client may belong to another account."
    />
    <Link to="/clients" className={cn(buttonVariants(), "self-start")}>
      Go to clients
    </Link>
  </>
);
