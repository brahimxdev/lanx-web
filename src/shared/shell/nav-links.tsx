import { Link, type LinkProps } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";

export interface NavItem {
  readonly to: LinkProps["to"];
  readonly label: string;
  readonly icon: LucideIcon;
}

interface NavLinksProps {
  readonly items: readonly NavItem[];
  readonly onNavigate?: () => void;
}

export const NavLinks = ({ items, onNavigate }: NavLinksProps) => (
  <nav aria-label="Main" className="flex-1">
    <ul className="flex flex-col gap-1">
      {items.map(({ to, label, icon: Icon }) => (
        <li key={label}>
          <Link
            to={to}
            activeOptions={{ exact: to === "/" }}
            onClick={onNavigate}
            className="text-muted-foreground hover:bg-border aria-[current=page]:bg-border aria-[current=page]:text-foreground aria-[current=page]:[&_svg]:text-primary rounded-control flex h-11 items-center gap-3 px-3 text-sm font-medium transition-colors aria-[current=page]:font-semibold lg:h-10"
          >
            <Icon aria-hidden strokeWidth={1.75} className="size-5 shrink-0" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
