import type { ReactNode } from "react";
import { Logo } from "@/shared/ui/logo";

export const AuthColumn = ({ children }: { readonly children: ReactNode }) => (
  <main
    data-theme="auth"
    className="isolate flex min-h-dvh flex-col items-center p-4 min-[480px]:justify-center min-[480px]:py-6"
  >
    <div aria-hidden className="auth-background">
      <div className="auth-grain" />
    </div>
    <div className="auth-card flex w-full max-w-120 flex-col gap-4 rounded-[24px] p-6 min-[480px]:rounded-[32px] min-[480px]:p-10">
      <Logo variant="mark" className="h-13 self-center" />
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
  <div className="flex flex-col gap-6">
    <div className="flex flex-col gap-1.5 text-center">
      <h1
        ref={focusTitle ? focusOnMount : undefined}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-[-0.02em] outline-none min-[480px]:text-[28px]/9"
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
