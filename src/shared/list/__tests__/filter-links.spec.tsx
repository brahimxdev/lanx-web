import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { type Choice, FilterLinks } from "..";

type Status = "open" | "closed" | "all";

const CHOICES: readonly Choice<Status>[] = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "all", label: "All" },
];

const setup = async (address: string) => {
  const rootRoute = createRootRoute();
  const Page = () => {
    const search: { status?: Status; q?: string } = route.useSearch();
    return (
      <FilterLinks
        label="Status"
        choices={CHOICES}
        current={search.status ?? "open"}
        linkFor={(status) => ({
          to: "/",
          search: { ...search, status: status === "open" ? undefined : status } as never,
        })}
      />
    );
  };
  const route = createRoute({ getParentRoute: () => rootRoute, path: "/", component: Page });
  const router = createRouter({
    routeTree: rootRoute.addChildren([route]),
    history: createMemoryHistory({ initialEntries: [address] }),
  });
  render(<RouterProvider router={router as never} />);
  await screen.findByRole("navigation", { name: "Status" });
  return router;
};

const currentLinks = () =>
  screen
    .getAllByRole("link")
    .filter((link) => link.hasAttribute("aria-current"))
    .map((link) => link.textContent);

it.each([
  ["/", "Open"],
  ["/?status=closed", "Closed"],
  ["/?status=all&q=harbour", "All"],
  ["/?q=harbour", "Open"],
])("marks only the current filter at %s", async (address, label) => {
  await setup(address);

  expect(currentLinks()).toEqual([label]);
});

it("goes to a filter by keyboard and marks it", async () => {
  const router = await setup("/?q=harbour");
  await userEvent.tab();
  await userEvent.tab();
  expect(screen.getByRole("link", { name: "Closed" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");

  await waitFor(() => expect(currentLinks()).toEqual(["Closed"]));
  expect(router.state.location.search).toEqual({ q: "harbour", status: "closed" });
});
