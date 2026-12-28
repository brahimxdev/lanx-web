import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Check, ChevronDown } from "lucide-react";
import { type FocusEventHandler, type Ref, useMemo, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { inputClasses } from "./input";

export interface ComboboxOption {
  readonly value: string;
  readonly label: string;
  readonly group?: string;
}

interface OptionGroup {
  readonly name: string;
  readonly items: readonly ComboboxOption[];
}

const groupsOf = (options: readonly ComboboxOption[]): readonly OptionGroup[] => {
  const groups = new Map<string, ComboboxOption[]>();
  for (const option of options) {
    const name = option.group ?? "";
    groups.set(name, [...(groups.get(name) ?? []), option]);
  }
  return [...groups].map(([name, items]) => ({ name, items }));
};

const isSameOption = (a: ComboboxOption, b: ComboboxOption | undefined) =>
  a.value === b?.value && a.label === b.label && a.group === b.group;

/** Base UI resets the text when its items change, so options built again in a render keep their identity. */
const useStableOptions = (options: readonly ComboboxOption[]): readonly ComboboxOption[] => {
  const [stable, setStable] = useState(options);
  const isSame =
    stable === options ||
    (stable.length === options.length &&
      stable.every((option, index) => isSameOption(option, options[index])));
  if (isSame) return stable;
  setStable(options);
  return options;
};

const ResultCount = () => {
  const count = ComboboxPrimitive.useFilteredItems<ComboboxOption | OptionGroup>().reduce(
    (total, item) => total + ("items" in item ? item.items.length : 1),
    0,
  );
  if (count === 0) return "No results";
  return count === 1 ? "1 result" : `${count} results`;
};

const Option = ({ option }: { readonly option: ComboboxOption }) => (
  <ComboboxPrimitive.Item
    value={option}
    className="data-highlighted:bg-muted rounded-control flex min-h-11 cursor-pointer items-center justify-between gap-3 px-2 py-2 text-sm lg:min-h-10"
  >
    <span className="min-w-0 break-words">{option.label}</span>
    <ComboboxPrimitive.ItemIndicator>
      <Check aria-hidden className="text-link size-5" />
    </ComboboxPrimitive.ItemIndicator>
  </ComboboxPrimitive.Item>
);

interface ComboboxProps {
  readonly options: readonly ComboboxOption[];
  readonly value: string | null;
  /** Null when the text is cleared. */
  readonly onChange: (value: string | null) => void;
  readonly onBlur?: FocusEventHandler;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly ref?: Ref<HTMLInputElement>;
}

export const Combobox = ({
  options: givenOptions,
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  className,
  ref,
}: ComboboxProps) => {
  const options = useStableOptions(givenOptions);
  const isGrouped = options.some(({ group }) => group !== undefined);
  const items = useMemo(() => (isGrouped ? groupsOf(options) : options), [isGrouped, options]);
  // A saved value can be missing from the options: still loading, or a timezone's older name.
  const selected = useMemo(
    () =>
      options.find((option) => option.value === value) ?? (value ? { value, label: value } : null),
    [options, value],
  );

  return (
    <ComboboxPrimitive.Root<ComboboxOption>
      items={items}
      value={selected}
      onValueChange={(option) => onChange(option?.value ?? null)}
      isItemEqualToValue={(a, b) => a.value === b.value}
      disabled={disabled}
      autoHighlight
    >
      <ComboboxPrimitive.InputGroup className="relative">
        <ComboboxPrimitive.Input
          ref={ref}
          placeholder={placeholder}
          onBlur={onBlur}
          className={cn(inputClasses, "pr-11", className)}
        />
        <ComboboxPrimitive.Trigger
          aria-label="Show options"
          className="text-muted-foreground absolute inset-y-0 right-0 flex w-11 cursor-pointer items-center justify-center disabled:cursor-not-allowed"
        >
          <ChevronDown aria-hidden className="size-5" />
        </ComboboxPrimitive.Trigger>
      </ComboboxPrimitive.InputGroup>
      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner align="start" sideOffset={8} className="z-50">
          <ComboboxPrimitive.Popup className="border-border bg-card rounded-panel flex max-h-[min(20rem,var(--available-height))] w-(--anchor-width) flex-col border shadow-lg">
            <ComboboxPrimitive.Status className="text-muted-foreground shrink-0 px-3 pt-2 pb-1 text-xs font-medium">
              <ResultCount />
            </ComboboxPrimitive.Status>
            <ComboboxPrimitive.List className="min-h-0 overflow-y-auto overscroll-contain px-1 pb-1 outline-none">
              {(item: ComboboxOption | OptionGroup) =>
                "items" in item ? (
                  <ComboboxPrimitive.Group key={item.name} items={item.items}>
                    <ComboboxPrimitive.GroupLabel className="text-muted-foreground px-2 pt-3 pb-1 text-xs font-medium">
                      {item.name}
                    </ComboboxPrimitive.GroupLabel>
                    <ComboboxPrimitive.Collection>
                      {(option: ComboboxOption) => <Option key={option.value} option={option} />}
                    </ComboboxPrimitive.Collection>
                  </ComboboxPrimitive.Group>
                ) : (
                  <Option key={item.value} option={item} />
                )
              }
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  );
};
