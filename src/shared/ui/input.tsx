import { Input as InputPrimitive } from "@base-ui/react/input";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";

export const inputClasses =
  "h-11 w-full min-w-0 rounded-control border border-input bg-card px-3 text-base text-foreground transition-colors placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground aria-invalid:border-destructive";

export const Input = ({ className, ...props }: ComponentProps<"input">) => (
  <InputPrimitive className={cn(inputClasses, className)} {...props} />
);
