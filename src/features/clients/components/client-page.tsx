import { Link } from "@tanstack/react-router";
import { type ReactNode, use, useId, useState } from "react";
import { useCountries } from "@/shared/api/reference";
import { addressLines } from "@/shared/lib/address";
import { formatDateOnly, todayIn } from "@/shared/lib/dates";
import { buttonVariants } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { PageBanner, PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusBadge } from "@/shared/ui/status-badge";
import { isClientMissing, useClient } from "../api";
import { mailtoHref, personName, telHref } from "../domain/client-details";
import type { Client } from "../domain/client-schema";
import { ClientActions } from "./client-actions";
import { ClientLoadError } from "./client-load-error";
import { ClientNotFound } from "./client-not-found";

const COLUMNS =
  "grid gap-6 max-xl:max-w-180 xl:grid-cols-[minmax(0,45rem)_minmax(18rem,1fr)] xl:items-start xl:gap-8";
const PANEL = "border-border bg-card rounded-panel flex flex-col gap-4 border p-4 md:p-6";

const Panel = ({ title, children }: { readonly title: string; readonly children: ReactNode }) => {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={PANEL}>
      <h2 id={titleId} className="text-lg/7 font-semibold">
        {title}
      </h2>
      <dl className="flex flex-col gap-4 md:gap-3">{children}</dl>
    </section>
  );
};

const Detail = ({ label, children }: { readonly label: string; readonly children: ReactNode }) => (
  <div className="flex flex-col gap-1 md:flex-row md:items-baseline md:gap-4">
    <dt className="text-muted-foreground text-sm md:w-40 md:shrink-0">{label}</dt>
    <dd className="min-w-0 wrap-anywhere">
      {children || <span className="text-muted-foreground">Not set</span>}
    </dd>
  </div>
);

const ContactLink = ({ href, children }: { readonly href: string; readonly children: string }) => (
  <a
    href={href}
    className="text-link relative inline-block after:absolute after:inset-x-0 after:-inset-y-2.5 hover:underline md:after:hidden"
  >
    {children}
  </a>
);

const Phone = ({ phone }: { readonly phone: string }) => {
  const href = telHref(phone);
  return href === null ? phone : <ContactLink href={href}>{phone}</ContactLink>;
};

interface ClientDetailsProps {
  readonly client: Client;
  readonly timezone: string;
}

const ClientDetails = ({ client, timezone }: ClientDetailsProps) => {
  const notesId = useId();
  const countries = useCountries();
  const country = countries.data?.find(({ code }) => code === client.country);
  const address = addressLines(
    { ...client, line1: client.addressLine1, line2: client.addressLine2 },
    country?.name ?? null,
  );

  return (
    <div className={COLUMNS}>
      <div className="flex min-w-0 flex-col gap-6">
        <Panel title="Contact">
          <Detail label="Email">
            <ContactLink href={mailtoHref(client.email)}>{client.email}</ContactLink>
          </Detail>
          <Detail label="Phone">{client.phone && <Phone phone={client.phone} />}</Detail>
        </Panel>
        <Panel title="Address and tax">
          <Detail label="Address">
            {address.length > 0 && (
              <span className="whitespace-pre-line">{address.join("\n")}</span>
            )}
          </Detail>
          <Detail label="Tax ID">{client.taxId}</Detail>
        </Panel>
      </div>
      <div className="flex min-w-0 flex-col gap-6 xl:gap-8 xl:pt-6">
        <section aria-labelledby={notesId} className="flex flex-col gap-2">
          <h2 id={notesId} className="text-lg/7 font-semibold">
            Private notes
          </h2>
          <p className="text-muted-foreground text-sm">Only you can see these.</p>
          {client.notes ? (
            <p className="wrap-anywhere whitespace-pre-line">{client.notes}</p>
          ) : (
            <p className="text-muted-foreground">No notes yet.</p>
          )}
        </section>
        <dl className="flex flex-col gap-1">
          <dt className="text-muted-foreground text-sm">Added</dt>
          <dd className="md:font-medium">
            {formatDateOnly(todayIn(timezone, new Date(client.createdAt)))}
          </dd>
        </dl>
      </div>
    </div>
  );
};

const ClientSkeleton = () => (
  <>
    <output className="sr-only">Loading</output>
    <div className="flex min-h-14 flex-col gap-1">
      <Skeleton className="h-8 w-56 max-w-full" />
      <Skeleton className="w-32" />
    </div>
    {use(PageBanner)}
    <div className={COLUMNS}>
      <div className="flex flex-col gap-6">
        {[1, 2].map((panel) => (
          <div key={panel} className={PANEL}>
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-6 w-64 max-w-full" />
            <Skeleton className="h-6 w-48 max-w-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-2 xl:pt-6">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-12" />
      </div>
    </div>
  </>
);

interface LoadedClientProps extends ClientDetailsProps {
  readonly onMissing: () => void;
}

const LoadedClient = ({ client, timezone, onMissing }: LoadedClientProps) => {
  const [isEmailInUse, setIsEmailInUse] = useState(false);
  const [seen, setSeen] = useState(client);
  if (seen !== client) {
    setSeen(client);
    setIsEmailInUse(false);
  }

  return (
    <>
      <PageHeader
        title={client.displayName}
        badge={client.status === "archived" && <StatusBadge status="archived" />}
        description={personName(client) ?? undefined}
        actions={
          <ClientActions client={client} onEmailInUse={setIsEmailInUse} onMissing={onMissing} />
        }
        actionsBelowOnPhone
      />
      {isEmailInUse && (
        <ErrorMessage
          error={null}
          message="Another active client uses this email. Change this client’s email, then restore them."
          action={
            <Link
              to="/clients/$id/edit"
              params={{ id: client.id }}
              className={buttonVariants({ variant: "outline" })}
            >
              Edit client
            </Link>
          }
        />
      )}
      <ClientDetails client={client} timezone={timezone} />
    </>
  );
};

interface ClientPageProps {
  readonly id: string;
  readonly timezone: string;
}

export const ClientPage = ({ id, timezone }: ClientPageProps) => {
  const { data: client, error, refetch } = useClient(id);

  if (isClientMissing(error)) return <ClientNotFound />;
  if (client !== undefined) {
    return <LoadedClient client={client} timezone={timezone} onMissing={() => void refetch()} />;
  }
  if (error === null) return <ClientSkeleton />;
  return <ClientLoadError title="Client" error={error} onRetry={() => void refetch()} />;
};
