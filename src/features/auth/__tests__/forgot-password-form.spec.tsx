import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { answerRefresh, problem } from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { renderApp } from "../../../../test/app";

const REQUEST = `${API_URL}/api/v1/auth/password-reset/request`;
const sent = () =>
  HttpResponse.json({ status: "sent_if_exists", detail: "API text" }, { status: 202 });

const answer = (...answers: (() => Response)[]) => {
  const bodies: unknown[] = [];
  server.use(
    http.post(REQUEST, async ({ request }) => {
      bodies.push(await request.json());
      return answers[Math.min(bodies.length, answers.length) - 1]?.() as HttpResponse<null>;
    }),
  );
  return bodies;
};
const open = async () => {
  const page = await renderApp("/forgot-password");
  await screen.findByRole("heading", { name: "Forgot your password?" });
  return page;
};
const email = () => screen.getByLabelText("Email");

it("sends the email once, then asks for the code with the email filled in", async () => {
  const bodies = answer(sent);
  const { href } = await open();
  await userEvent.type(email(), "Ada@Example.com{Enter}");

  expect(await screen.findByRole("heading", { name: "Choose a new password" })).toHaveFocus();
  expect(email()).toHaveValue("ada@example.com");
  expect(screen.getByText(/^If an account with a password uses this email/)).toHaveTextContent(
    "If an account with a password uses this email, a code is on its way. Google and GitHub accounts have no password here.",
  );
  expect(bodies).toEqual([{ email: "ada@example.com" }]);
  expect(href()).toBe("/reset-password");
});

it("doesn't wait for the session", async () => {
  const refreshes = answerRefresh(() => problem(401, "INVALID_TOKEN"));
  await open();

  expect(refreshes).toHaveLength(0);
});

it("asks for an email before sending anything", async () => {
  const bodies = answer(sent);
  await open();
  await userEvent.click(screen.getByRole("button", { name: "Send reset code" }));

  await waitFor(() => expect(email()).toHaveFocus());
  expect(email()).toHaveAccessibleDescription("Enter your email.");
  expect(bodies).toHaveLength(0);
});

it("puts the API's validation message beside the email", async () => {
  answer(() =>
    HttpResponse.json(
      { errorCode: "VALIDATION_FAILED", errors: [{ path: "email", message: "Bad email" }] },
      { status: 422 },
    ),
  );
  await open();
  await userEvent.type(email(), "ada@example.com{Enter}");

  await waitFor(() => expect(email()).toHaveAccessibleDescription("Bad email"));
});

it.each([
  [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
  [() => problem(500, "INTERNAL"), "Something went wrong."],
])("keeps the email after another error, to be sent again (%#)", async (fail, message) => {
  answer(fail, sent);
  await open();
  await userEvent.type(email(), "ada@example.com{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(email()).toHaveValue("ada@example.com");
  await userEvent.click(screen.getByRole("button", { name: "Send reset code" }));

  expect(await screen.findByRole("heading", { name: "Choose a new password" })).toBeVisible();
});

it("is linked from sign-in, and links back", async () => {
  answerRefresh(() => problem(401, "INVALID_TOKEN"));
  const { href } = await renderApp("/sign-in");
  await userEvent.click(await screen.findByRole("link", { name: "Forgot password?" }));
  await userEvent.click(await screen.findByRole("link", { name: "Back to sign in" }));

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(href()).toBe("/sign-in");
});
