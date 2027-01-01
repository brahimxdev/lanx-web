import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { ApiError } from "@/shared/api/api-error";
import { Button, buttonVariants } from "@/shared/ui/button";
import { messageOf } from "@/shared/ui/error-message";
import { toast } from "@/shared/ui/toast";
import { isClientMissing, useArchiveClient, useRestoreClient } from "../api";
import { type ClientAction, actionsFor } from "../domain/client-actions";
import type { Client } from "../domain/client-schema";

const showFailure = (error: unknown) => {
  if (error instanceof ApiError && error.status === 404) {
    toast.error({ title: "This client no longer exists." });
    return;
  }
  const requestId = error instanceof ApiError ? error.requestId : null;
  toast.error({
    title: messageOf(error),
    ...(requestId !== null && { description: `Request ID: ${requestId}` }),
  });
};

interface ClientActionsProps {
  readonly client: Client;
  readonly onEmailInUse: (isInUse: boolean) => void;
  /** Reads the client again, which shows that it is gone. */
  readonly onMissing: () => void;
}

export const ClientActions = ({ client, onEmailInUse, onMissing }: ClientActionsProps) => {
  const actions = useRef<HTMLDivElement>(null);
  const archive = useArchiveClient(client.id);
  const restore = useRestoreClient(client.id);
  const isPending = archive.isPending || restore.isPending;

  const moveFocus = (to: HTMLElement | null | undefined) => {
    const { activeElement } = document;
    if (activeElement === document.body || actions.current?.contains(activeElement)) to?.focus();
  };

  const run = async (action: Exclude<ClientAction, "edit">) => {
    const main = actions.current?.closest("main");
    onEmailInUse(false);
    try {
      await (action === "archive" ? archive : restore).mutateAsync();
      moveFocus(main?.querySelector("h1"));
      toast.success(
        action === "archive"
          ? { title: "Client archived", description: "You can’t use them on new documents." }
          : { title: "Client restored" },
      );
    } catch (error) {
      if (action === "restore" && error instanceof ApiError && error.code === "ALREADY_EXISTS") {
        onEmailInUse(true);
      } else if (isClientMissing(error)) {
        if (error instanceof ApiError && error.status === 404) showFailure(error);
        moveFocus(main);
        onMissing();
      } else {
        showFailure(error);
      }
    }
  };

  const mainAction: ClientAction = client.status === "archived" ? "restore" : "edit";
  const mainLast = actionsFor(client).toSorted(
    (a, b) => Number(a === mainAction) - Number(b === mainAction),
  );

  return (
    <div ref={actions} className="flex flex-wrap gap-3">
      {mainLast.map((action) => {
        const variant = action === mainAction ? "primary" : "outline";
        return action === "edit" ? (
          <Link
            key={action}
            to="/clients/$id/edit"
            params={{ id: client.id }}
            className={buttonVariants({ variant })}
          >
            Edit
          </Link>
        ) : (
          <Button
            key={action}
            variant={variant}
            disabled={isPending}
            focusableWhenDisabled
            aria-busy={isPending}
            onClick={() => void run(action)}
            className="data-disabled:pointer-events-none data-disabled:opacity-50"
          >
            {action === "archive" ? "Archive" : "Restore"}
          </Button>
        );
      })}
    </div>
  );
};
