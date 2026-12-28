import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";

interface SubmitButtonProps extends Omit<ComponentProps<typeof Button>, "type"> {
  readonly isPending: boolean;
}

/** Stays focusable while pending, so a keyboard user keeps their place. */
export const SubmitButton = ({ isPending, disabled, className, ...props }: SubmitButtonProps) => (
  <Button
    {...props}
    type="submit"
    disabled={isPending || disabled === true}
    focusableWhenDisabled={isPending}
    aria-busy={isPending}
    className={cn("data-disabled:pointer-events-none data-disabled:opacity-50", className)}
  />
);
