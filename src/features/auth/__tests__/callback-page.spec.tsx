import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse } from "msw";
import { expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderFresh } from "./support";

const open = (error?: string, redirectTo?: string) =>
  renderFresh(({ CallbackPage }) => () => <CallbackPage error={error} redirectTo={redirectTo} />);

const signedIn = () => HttpResponse.json(tokensFor("user-1", "token"));
const signedOut = () => problem(401, "INVALID_TOKEN");
const GENERAL = "Signing in didn’t work. Try again.";

it.each([
  ["/clients?page=2", "/clients?page=2"],
  [undefined, "/"],
  ["//evil.example", "/"],
])("signed in with redirectTo %s: goes to %s", async (redirectTo, expected) => {
  answerRefresh(signedIn);
  const { href } = await open(undefined, redirectTo);

  await waitFor(() => expect(href()).toBe(expected));
});

it.each([
  ["auth_oidc_email_unverified", /has no verified email/],
  ["auth_oidc_account_not_linkable", /already have an account with this email/],
  ["auth_oidc_failed", GENERAL],
  ["<script>", GENERAL],
])("shows the message for %s, never the code", async (error, message) => {
  const refreshes = answerRefresh(signedIn);
  await open(error);

  expect(await screen.findByRole("heading", { name: "Couldn’t sign you in" })).toBeInTheDocument();
  expect(screen.getByText(message)).toBeInTheDocument();
  expect(document.body).not.toHaveTextContent(error);
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/sign-in");
  expect(refreshes).toHaveLength(0);
});

it("signed out in the end: shows the general error and stays, keeping redirectTo", async () => {
  answerRefresh(signedOut);
  const { href } = await open(undefined, "/clients");

  expect(await screen.findByText(GENERAL)).toBeInTheDocument();
  expect(href()).toBe("/start");
  expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
    "href",
    "/sign-in?redirectTo=%2Fclients",
  );
});

it("unreachable: shows a spinner, then Retry", async () => {
  let fail = () => {};
  answerRefresh(
    () =>
      new Promise((resolve) => {
        fail = () => resolve(HttpResponse.error());
      }),
    signedIn,
  );
  const { href } = await open();
  expect(await screen.findByRole("status")).toHaveTextContent("Loading");
  fail();
  await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

  await waitFor(() => expect(href()).toBe("/"));
});
