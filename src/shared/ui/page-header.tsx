import { type ReactNode, createContext, use } from "react";

export const PageBanner = createContext<ReactNode>(null);

interface PageHeaderProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly actions?: ReactNode;
}

export const PageHeader = ({ title, description, actions }: PageHeaderProps) => (
  <>
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 tabIndex={-1} className="text-2xl font-semibold tracking-[-0.02em] outline-none">
          {title}
        </h1>
        {description !== undefined && (
          <p className="text-muted-foreground text-sm">{description}</p>
        )}
      </div>
      {actions !== undefined && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
    {use(PageBanner)}
  </>
);
