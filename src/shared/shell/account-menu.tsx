import type { LinkProps } from "@tanstack/react-router";
import { LogOut, Settings2 } from "lucide-react";
import { type User, session } from "@/shared/api/session";
import { Avatar } from "@/shared/ui/avatar";
import { Menu, MenuContent, MenuItem, MenuLink, MenuTrigger } from "@/shared/ui/menu";
import { toast } from "@/shared/ui/toast";

const signOut = async () => {
  try {
    await session.signOut();
  } catch {
    toast.error({ title: "Couldn’t sign out", description: "You’re still signed in. Try again." });
  }
};

interface AccountMenuProps {
  readonly user: User;
  /** Shown under the name. The email stands in until there is one. */
  readonly businessName?: string | null | undefined;
  readonly settingsTo: LinkProps["to"];
  readonly onNavigate?: () => void;
}

export const AccountMenu = ({ user, businessName, settingsTo, onNavigate }: AccountMenuProps) => (
  <div className="border-border -mb-1 border-t pt-1">
    <Menu>
      <MenuTrigger className="hover:bg-border rounded-control flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left transition-colors">
        <Avatar user={user} />
        <span className="flex min-w-0 flex-col">
          <span className="sr-only">Account: </span>
          <span className="truncate text-sm font-semibold">
            {[user.firstName, user.lastName].filter(Boolean).join(" ")}
          </span>
          <span className="text-muted-foreground truncate text-xs">
            {businessName || user.email}
          </span>
        </span>
      </MenuTrigger>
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
    </Menu>
  </div>
);
