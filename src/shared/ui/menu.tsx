import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Link, type LinkProps } from "@tanstack/react-router";
import type { ReactNode } from "react";

export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;

interface MenuContentProps {
  readonly side?: MenuPrimitive.Positioner.Props["side"];
  readonly children: ReactNode;
}

export const MenuContent = ({ side = "bottom", children }: MenuContentProps) => (
  <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner side={side} align="start" sideOffset={8} className="z-50">
      <MenuPrimitive.Popup className="border-border bg-card rounded-panel w-(--anchor-width) min-w-40 border p-1 shadow-lg outline-none">
        {children}
      </MenuPrimitive.Popup>
    </MenuPrimitive.Positioner>
  </MenuPrimitive.Portal>
);

const itemClasses =
  "data-highlighted:bg-muted rounded-control [&_svg]:text-muted-foreground flex h-11 cursor-pointer items-center gap-3 px-2 text-sm font-medium transition-colors lg:h-10 [&_svg]:size-5";

interface MenuItemProps {
  readonly onClick: () => void;
  readonly children: ReactNode;
}

export const MenuItem = ({ onClick, children }: MenuItemProps) => (
  <MenuPrimitive.Item onClick={onClick} className={itemClasses}>
    {children}
  </MenuPrimitive.Item>
);

interface MenuLinkProps {
  readonly to: LinkProps["to"];
  readonly onClick?: (() => void) | undefined;
  readonly children: ReactNode;
}

export const MenuLink = ({ to, onClick, children }: MenuLinkProps) => (
  <MenuPrimitive.LinkItem
    closeOnClick
    onClick={onClick}
    render={<Link to={to} />}
    className={itemClasses}
  >
    {children}
  </MenuPrimitive.LinkItem>
);
