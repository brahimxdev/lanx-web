import { Field as FieldPrimitive } from "@base-ui/react/field";
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/shared/lib/cn";
import { inputClasses } from "./input";

export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <div className="relative">
    <FieldPrimitive.Control
      render={
        <select
          className={cn(inputClasses, "appearance-none truncate pr-11", className)}
          {...props}
        />
      }
    />
    <ChevronDown
      aria-hidden
      className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2"
    />
  </div>
);
