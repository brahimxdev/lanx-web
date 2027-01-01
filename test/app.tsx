import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { vi } from "vitest";

export const resetApp = () => {
  vi.resetModules();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
};

/** The whole app. The session and config are one per page load, so each call loads them afresh. */
export const renderApp = async (address: string) => {
  resetApp();
  const { createAppRouter } = await import("@/router");
  const { session } = await import("@/shared/api/session");
  const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }));
  render(<RouterProvider router={router} />);
  return { router, session, href: () => router.state.location.href };
};
