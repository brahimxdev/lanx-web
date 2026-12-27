import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ReactNode } from "react";

interface FieldProps {
  readonly label: string;
  readonly description?: string;
  readonly error?: string | undefined;
  readonly children: ReactNode;
}

/** Connects the label, description and error to the `Input` inside it. */
export const Field = ({ label, description, error, children }: FieldProps) => (
  <FieldPrimitive.Root invalid={error !== undefined} className="flex flex-col gap-2">
    <FieldPrimitive.Label className="text-sm font-semibold">{label}</FieldPrimitive.Label>
    {children}
    {description !== undefined && (
      <FieldPrimitive.Description className="text-muted-foreground text-sm">
        {description}
      </FieldPrimitive.Description>
    )}
    {error !== undefined && (
      <FieldPrimitive.Error match role="alert" className="text-destructive text-sm">
        {error}
      </FieldPrimitive.Error>
    )}
  </FieldPrimitive.Root>
);
