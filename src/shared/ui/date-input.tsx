import { type ComponentProps, useRef } from "react";
import { Input } from "./input";

type DateInputProps = Omit<
  ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type"
> & {
  /** YYYY-MM-DD, or null when empty. */
  readonly value: string | null;
  /** `isValid` tells an empty field from a half-filled date: both give null. */
  readonly onChange: (value: string | null, isValid: boolean) => void;
};

export const DateInput = ({ value, onChange, onBlur, ...props }: DateInputProps) => {
  const wasValid = useRef(true);

  const report = (input: HTMLInputElement) => {
    wasValid.current = !input.validity.badInput;
    onChange(input.value || null, wasValid.current);
  };

  return (
    <Input
      // Without it, Chrome takes years of up to six digits.
      max="9999-12-31"
      {...props}
      type="date"
      value={value ?? ""}
      onChange={(event) => report(event.target)}
      onBlur={(event) => {
        // A half-filled date has the same value as an empty one, so React sends no change event.
        if (event.target.validity.badInput || !wasValid.current) report(event.target);
        onBlur?.(event);
      }}
    />
  );
};
