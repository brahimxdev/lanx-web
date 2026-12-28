import { OTPField } from "@base-ui/react/otp-field";
import type { ClipboardEvent, FocusEventHandler, Ref } from "react";

const LENGTH = 6;
const BOXES = Array.from({ length: LENGTH }, (_, index) => index);

interface CodeInputProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Runs after `onChange` when the last digit is in. */
  readonly onComplete?: (value: string) => void;
  readonly onBlur?: FocusEventHandler;
  readonly name?: string;
  readonly disabled?: boolean;
  readonly ref?: Ref<HTMLInputElement>;
}

export const CodeInput = ({
  value,
  onChange,
  onComplete,
  onBlur,
  name,
  disabled,
  ref,
}: CodeInputProps) => {
  // On its own, a paste keeps the digits before its box and cuts off the end of the code.
  const pasteWholeCode = (event: ClipboardEvent) => {
    const digits = event.clipboardData.getData("text/plain").replace(/\D/g, "");
    if (digits.length !== LENGTH) return;
    event.preventDefault();
    onChange(digits);
    onComplete?.(digits);
  };

  return (
    <OTPField.Root
      length={LENGTH}
      value={value}
      onValueChange={onChange}
      onValueComplete={(code) => onComplete?.(code)}
      name={name}
      disabled={disabled}
      onBlur={onBlur}
      className="grid grid-cols-6 gap-2"
    >
      {BOXES.map((index) => (
        <OTPField.Input
          key={index}
          ref={index === 0 ? ref : undefined}
          aria-label={index === 0 ? undefined : `Digit ${index + 1} of ${LENGTH}`}
          onPaste={pasteWholeCode}
          className="rounded-control border-input bg-card text-foreground disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive h-14 w-full min-w-0 border text-center text-lg font-medium tabular-nums transition-colors disabled:cursor-not-allowed"
        />
      ))}
    </OTPField.Root>
  );
};
