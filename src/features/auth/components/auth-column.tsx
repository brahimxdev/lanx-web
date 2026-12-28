import type { ReactNode } from "react";
import { Wordmark } from "@/shared/ui/wordmark";

export const AuthColumn = ({ children }: { readonly children: ReactNode }) => (
  <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:justify-center">
    <div className="flex w-full max-w-100 flex-col gap-6">
      <Wordmark className="text-[28px]/9" />
      {children}
    </div>
  </main>
);

interface AuthPageProps {
  readonly title: string;
  readonly description?: string;
  /** For a screen that replaces another without a page load, which would lose the focus. */
  readonly focusTitle?: boolean;
  readonly children: ReactNode;
}

const focusOnMount = (element: HTMLElement | null) => element?.focus();

export const AuthPage = ({ title, description, focusTitle = false, children }: AuthPageProps) => (
  <div className="flex flex-col gap-8">
    <div className="flex flex-col gap-2">
      <h1
        ref={focusTitle ? focusOnMount : undefined}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-[-0.02em] outline-none"
      >
        {title}
      </h1>
      {description !== undefined && (
        <p className="text-muted-foreground wrap-anywhere">{description}</p>
      )}
    </div>
    {children}
  </div>
);
