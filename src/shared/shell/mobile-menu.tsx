import { Menu as MenuIcon } from "lucide-react";
import { useRef, useState } from "react";
import type { User } from "@/shared/api/session";
import { buttonVariants } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/shared/ui/dialog";
import { Wordmark } from "@/shared/ui/wordmark";
import { AccountMenu } from "./account-menu";
import { type NavItem, NavLinks } from "./nav-links";

interface MobileMenuProps {
  readonly nav: readonly NavItem[];
  readonly user: User;
}

export const MobileMenu = ({ nav, user }: MobileMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const hasNavigated = useRef(false);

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
        title={<Wordmark className="pl-3" />}
        finalFocus={() =>
          hasNavigated.current ? document.querySelector<HTMLElement>("main h1") : true
        }
      >
        <NavLinks
          items={nav}
          onNavigate={() => {
            hasNavigated.current = true;
            setIsOpen(false);
          }}
        />
        <AccountMenu user={user} />
      </DialogContent>
    </Dialog>
  );
};
