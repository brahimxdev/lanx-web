import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import {
  answerRefresh,
  problem,
  tokensFor,
  unverifiedTokensFor,
} from "@/shared/api/session/__tests__/support";
import { answerBusiness } from "../../../../test/business";
import { API_URL, server } from "../../../../test/server";

const VERIFY = `${API_URL}/api/v1/auth/email/verify`;
const verified = () => HttpResponse.json(tokensFor("user-1", "token").user);
const signedOut = () => problem(401, "INVALID_TOKEN");

beforeEach(() => {
  vi.resetModules();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
});

const open = async (address = "/verify-email?token=secret") => {
  const { createAppRouter } = await import("@/router");
  const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }));
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Verify my email" });
  return { href: () => router.state.location.href, router };
};
const answer = (...answers: (() => Response)[]) => {
  const bodies: unknown[] = [];
  server.use(
    http.post(VERIFY, async ({ request }) => {
      bodies.push(await request.json());
      return answers[Math.min(bodies.length, answers.length) - 1]?.() as HttpResponse<null>;
    }),
  );
  return bodies;
};
const press = () => userEvent.click(screen.getByRole("button", { name: "Verify my email" }));

it("opening the link sends nothing", async () => {
  const sent = answer(verified);
  const refreshes = answerRefresh(signedOut);
  const { href } = await open();
  await new Promise((resolve) => setTimeout(resolve, 50));

  expect(sent).toHaveLength(0);
  expect(refreshes).toHaveLength(0);
  expect(href()).toBe("/verify-email?token=secret");
});

it("signed out: verifies, says so and offers sign-in", async () => {
  const sent = answer(verified);
  answerRefresh(signedOut);
  const { href, router } = await open();
  await press();

  expect(await screen.findByRole("heading", { name: "Your email is verified" })).toHaveFocus();
  expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  expect(sent).toEqual([{ token: "secret" }]);
  expect(href()).toBe("/verify-email");
  expect(router.history.length).toBe(1);
});

it("signed in: verifies and goes on to the app, without the banner", async () => {
  answerBusiness();
  answer(verified);
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token")));
  await open();
  await press();

  expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Verify email" })).not.toBeInTheDocument();
});

it("still says it worked when the session can't be loaded", async () => {
  answer(verified);
  answerRefresh(() => HttpResponse.error());
  await open();
  await press();

  expect(await screen.findByRole("heading", { name: "Your email is verified" })).toBeVisible();
});

it.each([
  ["AUTH_LINK_INVALID", 400],
  ["VALIDATION_FAILED", 422],
])("%s: says the link is no longer valid and leads to a new code", async (code, status) => {
  answer(() => problem(status, code));
  answerRefresh(() => HttpResponse.json(unverifiedTokensFor("user-1", "token")));
  const { href } = await open();
  await press();
  expect(
    await screen.findByRole("heading", { name: "This link is no longer valid" }),
  ).toHaveFocus();
  expect(href()).toBe("/verify-email");
  await userEvent.click(screen.getByRole("button", { name: "Get a new code" }));

  expect(await screen.findByRole("button", { name: "Send a new code" })).toBeInTheDocument();
});

it.each([
  [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
  [() => problem(500, "INTERNAL"), "Something went wrong."],
])("can be sent again after another error (%#)", async (fail, message) => {
  const sent = answer(fail, verified);
  answerRefresh(signedOut);
  await open();
  await press();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  await press();

  expect(await screen.findByRole("heading", { name: "Your email is verified" })).toBeVisible();
  expect(sent).toEqual([{ token: "secret" }, { token: "secret" }]);
});

it("sends a token of digits as text", async () => {
  const sent = answer(verified);
  answerRefresh(signedOut);
  await open("/verify-email?token=12345");
  await press();

  await waitFor(() => expect(sent).toEqual([{ token: "12345" }]));
});
