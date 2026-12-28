import { type LinkProps, useRouterState } from "@tanstack/react-router";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import type { User } from "@/shared/api/session";
import { Logo } from "@/shared/ui/logo";
import { PageBanner } from "@/shared/ui/page-header";
import { Toaster } from "@/shared/ui/toast";
import { AccountMenu } from "./account-menu";
import { MobileMenu } from "./mobile-menu";
import { type NavItem, NavLinks } from "./nav-links";

interface ShellFrameProps {
  readonly sidebar?: ReactNode;
  readonly topBarAction?: ReactNode;
  readonly mainRef?: RefObject<HTMLElement | null>;
  readonly children: ReactNode;
}

export const ShellFrame = ({ sidebar, topBarAction, mainRef, children }: ShellFrameProps) => (
  <div className="flex min-h-dvh flex-col lg:flex-row">
    <div className="border-border bg-sidebar sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r px-4 pt-6 pb-4 lg:flex">
      <Logo className="mx-3 mb-6 self-start" />
      {sidebar}
    </div>
    <header className="border-border bg-card flex h-14 shrink-0 items-center justify-between border-b pr-1.5 pl-4 md:h-16 md:pr-5.5 md:pl-8 lg:hidden">
      <Logo />
      {topBarAction}
    </header>
    <main
      ref={mainRef}
      tabIndex={-1}
      className="flex min-w-0 flex-1 flex-col gap-6 px-4 py-6 outline-none md:p-8 lg:px-12"
    >
      {children}
    </main>
  </div>
);

const useHeadingFocus = (mainRef: RefObject<HTMLElement | null>) => {
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current !== undefined && previous.current !== pathname) {
      (mainRef.current?.querySelector<HTMLElement>("h1") ?? mainRef.current)?.focus();
    }
    previous.current = pathname;
  }, [pathname, mainRef]);
};

interface AppShellProps {
  readonly user: User;
  readonly businessName?: string | null | undefined;
  readonly nav: readonly NavItem[];
  readonly settingsTo: LinkProps["to"];
  /** Shown below the title of every page. */
  readonly banner?: ReactNode;
  readonly children: ReactNode;
}

export const AppShell = ({
  user,
  businessName,
  nav,
  settingsTo,
  banner,
  children,
}: AppShellProps) => {
  const mainRef = useRef<HTMLElement>(null);
  useHeadingFocus(mainRef);

  return (
    <>
      <button
        type="button"
        onClick={() => mainRef.current?.focus()}
        className="bg-primary text-primary-foreground rounded-button sr-only z-50 text-sm font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-5 focus:py-3"
      >
        Skip to content
      </button>
      <ShellFrame
        mainRef={mainRef}
        sidebar={
          <>
            <NavLinks items={nav} />
            <AccountMenu user={user} businessName={businessName} settingsTo={settingsTo} />
          </>
        }
        topBarAction={
          <MobileMenu nav={nav} user={user} businessName={businessName} settingsTo={settingsTo} />
        }
      >
        <PageBanner value={banner}>{children}</PageBanner>
      </ShellFrame>
      <Toaster />
    </>
  );
};
