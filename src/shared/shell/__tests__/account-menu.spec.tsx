import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { type User, session, useSession } from "@/shared/api/session";
import { tokensFor } from "@/shared/api/session/__tests__/support";
import { AccountMenu } from "../account-menu";

const Menu = ({ businessName }: { readonly businessName?: string | null | undefined }) => {
  const state = useSession();
  return state.status === "signed-in" ? (
    <AccountMenu user={state.user} businessName={businessName} settingsTo="/settings" />
  ) : null;
};

const open = async (changes: Partial<User> = {}, businessName?: string | null) => {
  const tokens = tokensFor("user-1", "token");
  const user = { ...tokens.user, lastName: "Obi", ...changes };
  session.start({ ...tokens, user });
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => <Menu businessName={businessName} />,
      notFoundComponent: () => null,
    }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  render(<RouterProvider router={router as never} />);
  return { user, router, button: await screen.findByRole("button", { name: /^Account:/ }) };
};
const photoIn = (button: HTMLElement) => button.querySelector("img");

it("shows a new name and photo at once, and the initials when the photo goes", async () => {
  const { user, button } = await open();
  expect(button).toHaveTextContent("AOAccount: Ada Obi");
  act(() => session.updateUser({ ...user, firstName: "Zoë", avatarUrl: "https://a.test/1.webp" }));
  expect(button).toHaveAccessibleName(/Zoë Obi/);
  expect(photoIn(button)).toHaveAttribute("src", "https://a.test/1.webp");
  act(() => session.updateUser({ ...user, avatarUrl: null }));

  expect(photoIn(button)).toBeNull();
  expect(button).toHaveTextContent("AO");
});

it("shows the initials for a photo that doesn't load, and tries a new one", async () => {
  const { user, button } = await open({ avatarUrl: "https://a.test/gone.webp" });
  fireEvent.error(photoIn(button) as HTMLImageElement);
  expect(photoIn(button)).toBeNull();
  expect(button).toHaveTextContent("AO");
  act(() => session.updateUser({ ...user, avatarUrl: "https://a.test/2.webp" }));

  expect(photoIn(button)).toHaveAttribute("src", "https://a.test/2.webp");
});

it.each([
  ["Okafor Studio", "Okafor Studio"],
  [null, "user-1@example.com"],
  [undefined, "user-1@example.com"],
])("with the business name %j, shows %s under the name", async (businessName, shown) => {
  const { button } = await open({}, businessName);

  expect(button).toHaveTextContent(new RegExp(`Ada Obi${shown}$`));
});

it("goes to Settings by keyboard", async () => {
  const { router, button } = await open();
  button.focus();
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByRole("menuitem", { name: "Settings" })).toHaveAttribute(
    "href",
    "/settings",
  );
  await userEvent.keyboard("{Enter}");

  expect(router.state.location.pathname).toBe("/settings");
});
