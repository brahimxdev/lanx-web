import type { LinkProps } from "@tanstack/react-router";
import { Menu as MenuIcon } from "lucide-react";
import { useRef, useState } from "react";
import type { User } from "@/shared/api/session";
import { buttonVariants } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { Logo } from "@/shared/ui/logo";
import { AccountMenu } from "./account-menu";
import { type NavItem, NavLinks } from "./nav-links";

interface MobileMenuProps {
  readonly nav: readonly NavItem[];
  readonly user: User;
  readonly businessName?: string | null | undefined;
  readonly settingsTo: LinkProps["to"];
}

export const MobileMenu = ({ nav, user, businessName, settingsTo }: MobileMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const hasNavigated = useRef(false);

  const closeAfterNavigation = () => {
    hasNavigated.current = true;
    setIsOpen(false);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        hasNavigated.current = false;
        setIsOpen(open);
      }}
    >
      <DialogTrigger
        aria-label="Open menu"
        className={buttonVariants({ variant: "ghost", size: "icon" })}
      >
        <MenuIcon aria-hidden />
      </DialogTrigger>
      <DialogContent
        side="left"
        closeLabel="Close menu"
        title={<Logo className="ml-3" />}
        finalFocus={() =>
          hasNavigated.current ? document.querySelector<HTMLElement>("main h1") : true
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
