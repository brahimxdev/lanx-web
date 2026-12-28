import { LogOut } from "lucide-react";
import { type User, session } from "@/shared/api/session";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/shared/ui/menu";
import { toast } from "@/shared/ui/toast";

const signOut = async () => {
  try {
    await session.signOut();
  } catch {
    toast.error({ title: "Couldn’t sign out", description: "You’re still signed in. Try again." });
  }
};

const initialsOf = ({ firstName, lastName }: User): string =>
  [firstName, lastName ?? ""].map((name) => /^./u.exec(name)?.[0].toUpperCase() ?? "").join("");

export const AccountMenu = ({ user }: { readonly user: User }) => (
  <div className="border-border -mb-1 border-t pt-1">
    <Menu>
      <MenuTrigger className="hover:bg-border rounded-control flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left transition-colors">
        <span
          aria-hidden
          className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
        >
          {initialsOf(user)}
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="sr-only">Account: </span>
          <span className="truncate text-sm font-semibold">
            {[user.firstName, user.lastName].filter(Boolean).join(" ")}
          </span>
          <span className="text-muted-foreground truncate text-xs">{user.email}</span>
        </span>
      </MenuTrigger>
      <MenuContent side="top">
        <MenuItem onClick={() => void signOut()}>
          <LogOut aria-hidden strokeWidth={1.75} />
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  </div>
);
