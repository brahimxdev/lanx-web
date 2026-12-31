import type { LinkProps } from "@tanstack/react-router";
import type { User } from "@/shared/api/session";
import { Avatar } from "@/shared/ui/avatar";
import { Menu, MenuTrigger } from "@/shared/ui/menu";
import { usePopupOnDemand } from "./use-popup-on-demand";

const loadContent = async () => (await import("./account-menu-content")).AccountMenuContent;

interface AccountMenuProps {
  readonly user: User;
  /** Shown under the name. The email stands in until there is one. */
  readonly businessName?: string | null | undefined;
  readonly settingsTo: LinkProps["to"];
  readonly onNavigate?: () => void;
}

export const AccountMenu = ({ user, businessName, settingsTo, onNavigate }: AccountMenuProps) => {
  const { Content, isOpen, onOpenChange, preload } = usePopupOnDemand(loadContent);

  return (
    <div className="border-border -mb-1 border-t pt-1">
      <Menu open={isOpen} onOpenChange={onOpenChange}>
        <MenuTrigger
          onPointerEnter={preload}
          onFocus={preload}
          className="hover:bg-border rounded-control flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left transition-colors"
        >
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
        {Content && <Content settingsTo={settingsTo} onNavigate={onNavigate} />}
      </Menu>
    </div>
  );
};
