import { Menu as MenuIcon } from "lucide-react";
import { useRef } from "react";
import { buttonVariants } from "@/shared/ui/button";
import type { MobileMenuProps } from "./mobile-menu-dialog";
import { usePopupOnDemand } from "./use-popup-on-demand";

const loadDialog = async () => (await import("./mobile-menu-dialog")).MobileMenuDialog;

export const MobileMenu = (props: MobileMenuProps) => {
  const { Content, isOpen, onOpenChange, preload } = usePopupOnDemand(loadDialog);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const isTouchRef = useRef(false);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onPointerEnter={preload}
        onFocus={preload}
        onPointerDown={({ pointerType }) => {
          isTouchRef.current = pointerType === "touch";
        }}
        onClick={({ detail }) => {
          // A press by keyboard has no pointer event to reset this.
          if (detail === 0) isTouchRef.current = false;
          onOpenChange(true);
        }}
        className={buttonVariants({ variant: "ghost", size: "icon" })}
      >
        <MenuIcon aria-hidden />
      </button>
      {Content && (
        <Content
          {...props}
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          triggerRef={triggerRef}
          isTouchRef={isTouchRef}
        />
      )}
    </>
  );
};
