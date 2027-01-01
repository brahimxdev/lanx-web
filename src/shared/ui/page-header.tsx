import { type ReactNode, createContext, use } from "react";
import { cn } from "@/shared/lib/cn";

export const PageBanner = createContext<ReactNode>(null);

interface PageHeaderProps {
  readonly title: string;
  /** Beside the title, outside the heading. */
  readonly badge?: ReactNode;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
  readonly actionsBelowOnPhone?: boolean;
}

export const PageHeader = ({
  title,
  badge,
  description,
  actions,
  actionsBelowOnPhone = false,
}: PageHeaderProps) => (
  <>
    <header
      className={cn(
        "flex flex-wrap items-center justify-between gap-4",
        actionsBelowOnPhone && "max-md:flex-col max-md:items-start",
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-start gap-3">
          <h1
            tabIndex={-1}
            className="min-w-0 text-2xl font-semibold tracking-[-0.02em] wrap-anywhere outline-none"
          >
            {title}
          </h1>
          {Boolean(badge) && <div className="flex h-8 shrink-0 items-center">{badge}</div>}
        </div>
        {description !== undefined && (
          <p className="text-muted-foreground text-sm wrap-anywhere">{description}</p>
        )}
      </div>
      {actions !== undefined && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
    {use(PageBanner)}
  </>
);
