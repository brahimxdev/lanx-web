import { Link, type LinkProps } from "@tanstack/react-router";
import type { Choice } from "./choice";

interface FilterLinksProps<Value extends string> {
  readonly label: string;
  readonly choices: readonly Choice<Value>[];
  readonly current: Value;
  readonly linkFor: (value: Value) => LinkProps;
}

export const FilterLinks = <Value extends string>({
  label,
  choices,
  current,
  linkFor,
}: FilterLinksProps<Value>) => (
  <nav aria-label={label}>
    <ul className="flex flex-wrap md:gap-1">
      {choices.map((choice) => (
        <li key={choice.value}>
          <Link
            {...linkFor(choice.value)}
            // By default the router also marks a link whose search is only part of the current one.
            activeOptions={{ exact: true, includeSearch: true }}
            aria-current={choice.value === current ? "page" : undefined}
            className="text-muted-foreground hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:text-foreground rounded-control flex h-11 items-center px-3 text-sm font-medium whitespace-nowrap transition-colors aria-[current=page]:font-semibold lg:h-10"
          >
            {choice.label}
          </Link>
        </li>
      ))}
    </ul>
  </nav>
);
