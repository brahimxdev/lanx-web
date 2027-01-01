import { Link, useNavigate } from "@tanstack/react-router";
import { useIdempotencyKey } from "@/shared/api/idempotency";
import { buttonVariants } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { toast } from "@/shared/ui/toast";
import { useCreateClient } from "../api";
import { newClientOf } from "../domain/client-schema";
import { ClientForm } from "./client-form";

export const NewClient = () => {
  const navigate = useNavigate();
  const create = useCreateClient();
  const keys = useIdempotencyKey();

  return (
    <>
      <PageHeader title="New client" />
      <ClientForm
        submitLabel="Add client"
        cancel={
          <Link to="/clients" className={buttonVariants({ variant: "ghost" })}>
            Cancel
          </Link>
        }
        onSave={async (values) => {
          const body = newClientOf(values);
          const { id } = await create.mutateAsync({ body, idempotencyKey: keys.keyFor(body) });
          keys.reset();
          toast.success({ title: "Client added" });
          await navigate({ to: "/clients/$id", params: { id } });
        }}
      />
    </>
  );
};
