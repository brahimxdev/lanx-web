import type { LinkProps } from "@tanstack/react-router";
import { LogOut, Settings2 } from "lucide-react";
import { session } from "@/shared/api/session";
import { MenuContent, MenuItem, MenuLink } from "@/shared/ui/menu-content";
import { toast } from "@/shared/ui/toast";

const signOut = async () => {
  try {
    await session.signOut();
  } catch {
    toast.error({ title: "Couldn’t sign out", description: "You’re still signed in. Try again." });
  }
};

interface AccountMenuContentProps {
  readonly settingsTo: LinkProps["to"];
  readonly onNavigate?: (() => void) | undefined;
}

export const AccountMenuContent = ({ settingsTo, onNavigate }: AccountMenuContentProps) => (
  <MenuContent side="top">
    <MenuLink to={settingsTo} onClick={onNavigate}>
      <Settings2 aria-hidden strokeWidth={1.75} />
      Settings
    </MenuLink>
    <MenuItem onClick={() => void signOut()}>
      <LogOut aria-hidden strokeWidth={1.75} />
      Sign out
    </MenuItem>
  </MenuContent>
);
