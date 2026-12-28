import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";

const resetApp = () => {
  vi.resetModules();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
};

/** The session and config are one per page load, so each call loads them afresh. */
export const renderFresh = async (
  build: (auth: typeof import("..")) => () => React.ReactNode,
): Promise<{ readonly href: () => string }> => {
  resetApp();
  const component = build(await import(".."));
  const { queryClient } = await import("@/shared/api/session");
  const router = createRouter({
    routeTree: createRootRoute({ component, notFoundComponent: () => null }),
    history: createMemoryHistory({ initialEntries: ["/start"] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  return { href: () => router.state.location.href };
};

/** The whole app, for screens that pass something to the next one. */
export const renderApp = async (address: string) => {
  resetApp();
  const { createAppRouter } = await import("@/router");
  const { session } = await import("@/shared/api/session");
  const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }));
  render(<RouterProvider router={router} />);
  return { router, session, href: () => router.state.location.href };
};
