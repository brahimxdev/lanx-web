import { useBlocker } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { session } from "@/shared/api/session";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter } from "@/shared/ui/dialog";

interface UnsavedChangesOptions {
  readonly isDirty: boolean;
  readonly isSaving: boolean;
}

export const useUnsavedChanges = ({ isDirty, isSaving }: UnsavedChangesOptions): ReactNode => {
  // Read when leaving: the way to sign-in starts before this form is gone.
  const hasUnsaved = () => isDirty && !isSaving && session.getState().status === "signed-in";
  const { status, proceed, reset } = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname && hasUnsaved(),
    enableBeforeUnload: hasUnsaved,
    withResolver: true,
  });

  return (
    <Dialog open={status === "blocked"} onOpenChange={(open) => !open && reset?.()}>
      <DialogContent title="Leave without saving?">
        <DialogDescription>Your changes will be lost.</DialogDescription>
        <DialogFooter>
          <Button variant="outline" onClick={() => reset?.()}>
            Keep editing
          </Button>
          <Button variant="destructive" onClick={() => proceed?.()}>
            Leave
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
