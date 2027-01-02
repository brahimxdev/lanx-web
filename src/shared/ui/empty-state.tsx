import type { ReactNode } from "react";

interface EmptyStateProps {
  readonly title: string;
  readonly children?: ReactNode;
  readonly action?: ReactNode;
}

export const EmptyState = ({ title, children, action }: EmptyStateProps) => (
  <section className="border-border bg-card rounded-panel flex flex-col items-start gap-6 border px-4 py-6 md:px-6 md:py-8">
    <div className="flex flex-col gap-2">
      <h2 className="text-lg/7 font-semibold">{title}</h2>
      {children !== undefined && <p className="text-muted-foreground">{children}</p>}
    </div>
    {action}
  </section>
);
