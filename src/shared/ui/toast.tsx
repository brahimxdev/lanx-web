import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { buttonVariants } from "./button";

const manager = ToastPrimitive.createToastManager();

interface ToastText {
  readonly title: string;
  readonly description?: string;
}

export const toast = {
  success: (text: ToastText) => manager.add({ ...text, type: "success" }),
  error: (text: ToastText) => manager.add({ ...text, type: "error", priority: "high" }),
};

const ToastList = () =>
  ToastPrimitive.useToastManager().toasts.map((item) => (
    <ToastPrimitive.Root
      key={item.id}
      toast={item}
      swipeDirection={[]}
      className="border-input bg-card rounded-panel border data-limited:hidden"
    >
      <ToastPrimitive.Content className="flex items-start gap-3 py-1 pr-1 pl-4">
        {item.type === "error" ? (
          <CircleAlert aria-hidden className="text-destructive my-3 size-5 shrink-0" />
        ) : (
          <CircleCheck
            aria-hidden
            className="text-status-success-foreground my-3 size-5 shrink-0"
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col py-3">
          <ToastPrimitive.Title className="text-sm font-semibold" />
          <ToastPrimitive.Description className="text-muted-foreground text-sm" />
        </div>
        <ToastPrimitive.Close
          aria-label="Dismiss"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <X aria-hidden />
        </ToastPrimitive.Close>
      </ToastPrimitive.Content>
    </ToastPrimitive.Root>
  ));

export const Toaster = () => (
  <ToastPrimitive.Provider toastManager={manager}>
    <ToastPrimitive.Portal>
      <ToastPrimitive.Viewport className="fixed inset-x-4 bottom-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-96">
        <ToastList />
      </ToastPrimitive.Viewport>
    </ToastPrimitive.Portal>
  </ToastPrimitive.Provider>
);
