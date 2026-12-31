import type { LinkProps } from "@tanstack/react-router";
import { type RefObject, useRef } from "react";
import type { User } from "@/shared/api/session";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { Logo } from "@/shared/ui/logo";
import { AccountMenu } from "./account-menu";
import { type NavItem, NavLinks } from "./nav-links";

export interface MobileMenuProps {
  readonly nav: readonly NavItem[];
  readonly user: User;
  readonly businessName?: string | null | undefined;
  readonly settingsTo: LinkProps["to"];
}

export interface MobileMenuDialogProps extends MobileMenuProps {
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly isTouchRef: RefObject<boolean>;
}

export const MobileMenuDialog = ({
  nav,
  user,
  businessName,
  settingsTo,
  isOpen,
  onOpenChange,
  triggerRef,
  isTouchRef,
}: MobileMenuDialogProps) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const hasNavigated = useRef(false);

  const closeAfterNavigation = () => {
    hasNavigated.current = true;
    onOpenChange(false);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        hasNavigated.current = false;
        onOpenChange(open);
      }}
    >
      <DialogContent
        ref={popupRef}
        initialFocus={() => (isTouchRef.current ? popupRef.current : true)}
        side="left"
        closeLabel="Close menu"
        title={<Logo className="ml-3" />}
        finalFocus={() =>
          hasNavigated.current ? document.querySelector<HTMLElement>("main h1") : triggerRef.current
        }
      >
        <NavLinks items={nav} onNavigate={closeAfterNavigation} />
        <AccountMenu
          user={user}
          businessName={businessName}
          settingsTo={settingsTo}
          onNavigate={closeAfterNavigation}
        />
      </DialogContent>
    </Dialog>
  );
};
