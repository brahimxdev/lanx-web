import { Link } from "@tanstack/react-router";
import type { Ref } from "react";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusBadge } from "@/shared/ui/status-badge";
import { personName } from "../domain/client-details";
import type { Client } from "../domain/client-schema";

const PANEL = "border-border bg-card rounded-panel border";
const HEAD = "text-muted-foreground px-3 text-left font-normal first:pl-6 last:pr-6";
const CELL = "text-muted-foreground truncate px-3 last:pr-6 max-md:hidden";

const ClientRow = ({
  client,
  hasBadge,
}: {
  readonly client: Client;
  readonly hasBadge: boolean;
}) => {
  const person = personName(client);
  return (
    <tr className="group border-border relative border-t max-md:first:border-t-0 md:h-18">
      <td className="px-4 py-3.5 md:py-3 md:pr-3 md:pl-6">
        <div className="flex items-center gap-2">
          <Link
            to="/clients/$id"
            params={{ id: client.id }}
            data-client-name
            className="text-foreground focus-visible:after:outline-ring min-w-0 truncate text-base font-semibold group-hover:underline after:absolute after:inset-0 after:rounded-control focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
          >
            {client.displayName}
          </Link>
          {hasBadge && <StatusBadge status={client.status} />}
        </div>
        {person !== null && (
          <p className="text-muted-foreground truncate max-md:hidden">{person}</p>
        )}
        <p className="text-muted-foreground truncate md:hidden">{client.email}</p>
      </td>
      <td className={CELL}>{client.email}</td>
      <td className={CELL}>{client.phone ?? "Not set"}</td>
    </tr>
  );
};

interface ClientTableProps {
  readonly clients: readonly Client[];
  readonly hasBadges: boolean;
  readonly isStale: boolean;
  readonly ref: Ref<HTMLTableElement>;
}

export const ClientTable = ({ clients, hasBadges, isStale, ref }: ClientTableProps) => (
  <div className={PANEL}>
    <table
      ref={ref}
      aria-label="Clients"
      aria-busy={isStale}
      className={cn("w-full table-fixed text-sm transition-opacity", isStale && "opacity-50")}
    >
      <thead>
        <tr className="md:h-11">
          <th scope="col" className={cn(HEAD, "max-md:p-0 md:w-[42%]")}>
            <span className="max-md:sr-only">Client</span>
          </th>
          <th scope="col" className={cn(HEAD, "w-[33%] max-md:hidden")}>
            Email
          </th>
          <th scope="col" className={cn(HEAD, "max-md:hidden")}>
            Phone
          </th>
        </tr>
      </thead>
      <tbody>
        {clients.map((client) => (
          <ClientRow key={client.id} client={client} hasBadge={hasBadges} />
        ))}
      </tbody>
    </table>
  </div>
);

export const ClientTableSkeleton = () => (
  <div className={cn(PANEL, "divide-border divide-y")}>
    <output className="sr-only">Loading</output>
    <div className="hidden h-11 md:block" />
    {[1, 2, 3, 4, 5].map((row) => (
      <div key={row} className="flex h-18 flex-col justify-center gap-1 px-4 md:px-6">
        <Skeleton className="w-40" />
        <Skeleton className="w-56 max-w-full" />
      </div>
    ))}
  </div>
);
