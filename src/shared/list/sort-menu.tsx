import { ChevronDown } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { buttonVariants } from "@/shared/ui/button";
import { Menu, MenuTrigger } from "@/shared/ui/menu";
import { MenuContent, MenuRadioGroup, MenuRadioItem } from "@/shared/ui/menu-content";
import type { Choice } from "./choice";

interface SortMenuProps<Value extends string> {
  readonly choices: readonly Choice<Value>[];
  readonly current: Value;
  readonly onChange: (value: Value) => void;
}

export const SortMenu = <Value extends string>({
  choices,
  current,
  onChange,
}: SortMenuProps<Value>) => (
  <Menu>
    <MenuTrigger
      className={cn(
        buttonVariants({ variant: "outline" }),
        "rounded-control gap-1 px-3 md:gap-2 md:px-4",
      )}
    >
      <span>
        <span className="sr-only">Sort: </span>
        {choices.find(({ value }) => value === current)?.label}
      </span>
      <ChevronDown aria-hidden strokeWidth={1.75} className="text-muted-foreground" />
    </MenuTrigger>
    <MenuContent align="end">
      <MenuRadioGroup label="Sort" value={current} onValueChange={onChange}>
        {choices.map(({ value, label }) => (
          <MenuRadioItem key={value} value={value}>
            {label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </MenuContent>
  </Menu>
);
