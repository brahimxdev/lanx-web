import { type ComponentProps, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { parseMoney, toMoneyInput } from "@/shared/lib/money";
import { Input } from "./input";

const completed = (text: string): string =>
  text
    .trim()
    .replace(/^\.(?=\d)/, "0.")
    .replace(/(?<=\d)\.$/, "");

const textOf = (value: number | null, minorUnits: number): string =>
  value === null ? "" : toMoneyInput(value, minorUnits);

type MoneyInputProps = Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  /** Integer minor units, or null when empty. */
  readonly value: number | null;
  readonly minorUnits: number;
  /** `isValid` tells an empty field from text that isn't an amount: both give null. */
  readonly onChange: (value: number | null, isValid: boolean) => void;
};

export const MoneyInput = ({
  value,
  minorUnits,
  onChange,
  onFocus,
  onBlur,
  className,
  ...props
}: MoneyInputProps) => {
  const [text, setText] = useState(() => textOf(value, minorUnits));
  const [shown, setShown] = useState({ value, minorUnits });
  const [isFocused, setIsFocused] = useState(false);

  if (shown.value !== value || shown.minorUnits !== minorUnits) {
    setShown({ value, minorUnits });
    setText(textOf(value, minorUnits));
  }

  const isInvalid = completed(text) !== "" && parseMoney(completed(text), minorUnits) === null;

  return (
    <Input
      inputMode="decimal"
      autoComplete="off"
      {...props}
      {...(isInvalid && !isFocused && { "aria-invalid": true })}
      className={cn("text-right tabular-nums", className)}
      value={text}
      onChange={(event) => {
        const next = event.target.value;
        const amount = parseMoney(completed(next), minorUnits);
        setText(next);
        setShown({ value: amount, minorUnits });
        onChange(amount, amount !== null || completed(next) === "");
      }}
      onFocus={(event) => {
        setIsFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setIsFocused(false);
        const amount = parseMoney(completed(text), minorUnits);
        if (amount !== null) setText(toMoneyInput(amount, minorUnits));
        onBlur?.(event);
      }}
    />
  );
};
