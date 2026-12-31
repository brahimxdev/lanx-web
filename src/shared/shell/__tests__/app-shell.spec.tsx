import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { House } from "lucide-react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { session } from "@/shared/api/session";
import { tokensFor } from "@/shared/api/session/__tests__/support";
import { PageHeader } from "@/shared/ui/page-header";
import { AppShell, type NavItem } from "..";

const NAV: readonly NavItem[] = [
  { to: "/", label: "Home", icon: House },
  { to: "/sign-in", label: "Other", icon: House },
];
const { user } = tokensFor("user-1", "token-1");

const setup = async () => {
  const rootRoute = createRootRoute({
    component: () => (
      <AppShell user={user} nav={NAV} settingsTo="/sign-in">
        <Outlet />
      </AppShell>
    ),
  });
  const page = (path: string, title: string) =>
    createRoute({
      getParentRoute: () => rootRoute,
      path,
      component: () => <PageHeader title={title} />,
    });
  const router = createRouter({
    routeTree: rootRoute.addChildren([page("/", "Home"), page("/sign-in", "Other")]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router as never} />);
  await screen.findByRole("heading", { name: "Home" });
};

const accountButton = () => screen.getByRole("button", { name: /^Account:\s*Ada/ });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("AppShell", () => {
  it("skips to the content first by keyboard", async () => {
    await setup();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Skip to content" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    expect(screen.getByRole("main")).toHaveFocus();
  });

  it("marks the current page, and focuses the heading after a navigation but not on load", async () => {
    await setup();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(document.body).toHaveFocus();
    await userEvent.click(screen.getByRole("link", { name: "Other" }));

    await waitFor(() => expect(screen.getByRole("heading", { name: "Other" })).toHaveFocus());
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  });

  it("shows the logo in the sidebar, the top bar and the mobile menu", async () => {
    await setup();
    expect(screen.getAllByRole("img", { name: "Lanx" })).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const dialog = await screen.findByRole("dialog");

    expect(within(dialog).getByRole("img", { name: "Lanx" })).toBeInTheDocument();
  });

  it("opens the mobile menu after one press, focusing the first control", async () => {
    await setup();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Lanx" });

    await waitFor(() =>
      expect(within(dialog).getByRole("button", { name: "Close menu" })).toHaveFocus(),
    );
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("focuses the mobile menu itself when it is opened by touch", async () => {
    await setup();
    await userEvent.pointer({
      keys: "[TouchA]",
      target: screen.getByRole("button", { name: "Open menu" }),
    });

    await waitFor(() => expect(screen.getByRole("dialog")).toHaveFocus());
  });

  it("opens and closes the mobile menu by keyboard, returning focus", async () => {
    await setup();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Lanx" });
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it.each(["Home", "Other"])(
    "closes the mobile menu on going to %s and focuses its heading",
    async (name) => {
      await setup();
      await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
      const dialog = await screen.findByRole("dialog");
      await userEvent.click(within(dialog).getByRole("link", { name }));

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
      await waitFor(() => expect(screen.getByRole("heading", { name })).toHaveFocus());
    },
  );

  it("closes the mobile menu on going to Settings and focuses its heading", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: /^Account:/ }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Settings" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("heading", { name: "Other" })).toHaveFocus());
  });

  it("signs out from the account menu by keyboard", async () => {
    const signOut = vi.spyOn(session, "signOut").mockResolvedValue();
    await setup();
    accountButton().focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Settings" })).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    const item = await screen.findByRole("menuitem", { name: "Sign out" });
    await waitFor(() => expect(item).toHaveFocus());
    await userEvent.keyboard("{Enter}");

    expect(signOut).toHaveBeenCalledOnce();
  });

  it("says so when signing out fails", async () => {
    vi.spyOn(session, "signOut").mockRejectedValue(new Error("offline"));
    await setup();
    await userEvent.click(accountButton());
    await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

    expect((await screen.findAllByText("Couldn’t sign out")).length).toBeGreaterThan(0);
  });
});
