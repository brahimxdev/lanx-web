import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "./button";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

const SIDES = {
  center:
    "top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-6 rounded-panel p-6",
  left: "inset-y-0 left-0 w-72 gap-4 px-4 pt-1.5 pb-4",
};

interface DialogContentProps {
  readonly title: ReactNode;
  readonly closeLabel?: string;
  readonly side?: keyof typeof SIDES;
  readonly ref?: Ref<HTMLDivElement>;
  readonly initialFocus?: DialogPrimitive.Popup.Props["initialFocus"];
  readonly finalFocus?: DialogPrimitive.Popup.Props["finalFocus"];
  readonly children: ReactNode;
}

export const DialogContent = ({
  title,
  closeLabel = "Close",
  side = "center",
  ref,
  initialFocus,
  finalFocus,
  children,
}: DialogContentProps) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Backdrop className="bg-foreground/40 fixed inset-0 z-40" />
    <DialogPrimitive.Popup
      ref={ref}
      initialFocus={initialFocus}
      finalFocus={finalFocus}
      className={cn("bg-card fixed z-50 flex flex-col overflow-y-auto shadow-lg", SIDES[side])}
    >
      <div className="flex shrink-0 items-center justify-between">
        <DialogPrimitive.Title className="text-lg font-semibold">{title}</DialogPrimitive.Title>
        <DialogPrimitive.Close
          aria-label={closeLabel}
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <X aria-hidden />
        </DialogPrimitive.Close>
      </div>
      {children}
    </DialogPrimitive.Popup>
  </DialogPrimitive.Portal>
);

export const DialogDescription = ({ children }: { readonly children: ReactNode }) => (
  <DialogPrimitive.Description className="text-muted-foreground">
    {children}
  </DialogPrimitive.Description>
);

export const DialogFooter = ({ children }: { readonly children: ReactNode }) => (
  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>
);
