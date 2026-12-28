import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ReactNode } from "react";

interface FieldProps {
  readonly label: string;
  readonly description?: string;
  readonly error?: string | undefined;
  /** Shown beside the label, but after the input for a keyboard. */
  readonly action?: ReactNode;
  readonly children: ReactNode;
}

/** Connects the label, description and error to the `Input` inside it. */
export const Field = ({ label, description, error, action, children }: FieldProps) => (
  <FieldPrimitive.Root invalid={error !== undefined} className="relative flex flex-col gap-2">
    <FieldPrimitive.Label className="text-sm font-semibold">{label}</FieldPrimitive.Label>
    {children}
    {action !== undefined && (
      <div className="absolute top-2.5 right-0 -translate-y-1/2">{action}</div>
    )}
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
