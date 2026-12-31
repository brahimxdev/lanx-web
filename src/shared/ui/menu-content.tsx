import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Link, type LinkProps } from "@tanstack/react-router";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

interface MenuContentProps {
  readonly side?: MenuPrimitive.Positioner.Props["side"];
  readonly align?: MenuPrimitive.Positioner.Props["align"];
  readonly children: ReactNode;
}

export const MenuContent = ({ side = "bottom", align = "start", children }: MenuContentProps) => (
  <MenuPrimitive.Portal>
    <MenuPrimitive.Positioner side={side} align={align} sideOffset={8} className="z-50">
      <MenuPrimitive.Popup className="border-border bg-card rounded-panel w-max min-w-[max(10rem,var(--anchor-width))] border p-1 shadow-lg outline-none">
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

interface MenuRadioGroupProps<Value extends string> {
  readonly label: string;
  readonly value: Value;
  readonly onValueChange: (value: Value) => void;
  readonly children: ReactNode;
}

export const MenuRadioGroup = <Value extends string>({
  label,
  value,
  onValueChange,
  children,
}: MenuRadioGroupProps<Value>) => (
  <MenuPrimitive.RadioGroup<Value>
    aria-label={label}
    value={value}
    onValueChange={(next) => onValueChange(next)}
  >
    {children}
  </MenuPrimitive.RadioGroup>
);

interface MenuRadioItemProps {
  readonly value: string;
  readonly children: ReactNode;
}

export const MenuRadioItem = ({ value, children }: MenuRadioItemProps) => (
  <MenuPrimitive.RadioItem
    value={value}
    closeOnClick
    className={cn(itemClasses, "justify-between whitespace-nowrap")}
  >
    {children}
    <MenuPrimitive.RadioItemIndicator>
      <Check aria-hidden className="text-link!" />
    </MenuPrimitive.RadioItemIndicator>
  </MenuPrimitive.RadioItem>
);
