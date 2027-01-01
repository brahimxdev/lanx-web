import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import { inputClasses } from "./input";

export const Textarea = ({ className, rows = 5, ...props }: ComponentProps<"textarea">) => (
  <FieldPrimitive.Control
    render={
      <textarea
        rows={rows}
        className={cn(inputClasses, "block h-auto resize-y py-2", className)}
        {...props}
      />
    }
  />
);
