import { Field as FieldPrimitive } from "@base-ui/react/field";
import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

const RESERVED = { 1: "min-h-5", 2: "min-h-10" } as const;

interface FieldProps {
  readonly label: string;
  readonly description?: string;
  readonly error?: string | undefined;
  /** Shown beside the label, but after the input for a keyboard. */
  readonly action?: ReactNode;
  /** Lines kept free, so an error moves nothing. The error then takes the description's place. */
  readonly reserveError?: keyof typeof RESERVED;
  readonly children: ReactNode;
}

/** Connects the label, description and error to the `Input` inside it. */
export const Field = ({
  label,
  description,
  error,
  action,
  reserveError,
  children,
}: FieldProps) => {
  const isDescribed =
    description !== undefined && (reserveError === undefined || error === undefined);
  const size = reserveError === undefined ? "text-sm" : "text-[13px]/5";
  const messages = (
    <>
      {isDescribed && (
        <FieldPrimitive.Description className={cn("text-muted-foreground", size)}>
          {description}
        </FieldPrimitive.Description>
      )}
      {error !== undefined && (
        <FieldPrimitive.Error match role="alert" className={cn("text-destructive", size)}>
          {error}
        </FieldPrimitive.Error>
      )}
    </>
  );

  return (
    <FieldPrimitive.Root invalid={error !== undefined} className="relative flex flex-col gap-2">
      <FieldPrimitive.Label className="text-sm font-semibold">{label}</FieldPrimitive.Label>
      {children}
      {action !== undefined && (
        <div className="absolute top-2.5 right-0 -translate-y-1/2">{action}</div>
      )}
      {reserveError === undefined ? (
        messages
      ) : (
        <div className={RESERVED[reserveError]}>{messages}</div>
      )}
    </FieldPrimitive.Root>
  );
};
