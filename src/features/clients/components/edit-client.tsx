import { Link, useNavigate } from "@tanstack/react-router";
import { buttonVariants } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { toast } from "@/shared/ui/toast";
import { isClientMissing, useClient, useUpdateClient } from "../api";
import { clientChanges } from "../domain/client-schema";
import { ClientForm, ClientFormSkeleton } from "./client-form";
import { ClientLoadError } from "./client-load-error";
import { ClientNotFound } from "./client-not-found";

const TITLE = "Edit client";

export const EditClient = ({ id }: { readonly id: string }) => {
  const navigate = useNavigate();
  const { data: client, error, refetch } = useClient(id);
  const update = useUpdateClient(id);

  if (isClientMissing(error)) return <ClientNotFound />;
  if (client === undefined && error !== null) {
    return <ClientLoadError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  return (
    <>
      <PageHeader title={TITLE} />
      {client === undefined ? (
        <ClientFormSkeleton />
      ) : (
        <ClientForm
          client={client}
          submitLabel="Save changes"
          cancel={
            <Link
              to="/clients/$id"
              params={{ id }}
              className={buttonVariants({ variant: "ghost" })}
            >
              Cancel
            </Link>
          }
          onSave={async (values, dirtyFields) => {
            await update.mutateAsync(clientChanges(values, dirtyFields));
            toast.success({ title: "Changes saved" });
            await navigate({ to: "/clients/$id", params: { id } });
          }}
        />
      )}
    </>
  );
};
