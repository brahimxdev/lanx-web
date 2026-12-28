import { Link, type LinkProps, Outlet, createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/shared/ui/page-header";

const SECTIONS: readonly { readonly to: LinkProps["to"]; readonly label: string }[] = [
  { to: "/settings/profile", label: "Profile" },
];

const Settings = () => (
  <>
    <PageHeader title="Settings" />
    <div className="flex w-full max-w-160 flex-col gap-8">
      <nav aria-label="Settings" className="border-border border-b">
        <ul className="flex gap-6">
          {SECTIONS.map(({ to, label }) => (
            <li key={label} className="-mb-px">
              <Link
                to={to}
                className="text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground flex h-11 items-center border-b-2 border-transparent text-sm font-medium transition-colors aria-[current=page]:font-semibold"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Outlet />
    </div>
  </>
);

export const Route = createFileRoute("/_app/settings")({ component: Settings });
