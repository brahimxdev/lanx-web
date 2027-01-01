import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { renderApp } from "../../../../test/app";

const CONFIRM = `${API_URL}/api/v1/auth/password-reset/confirm`;
const PASSWORD = "new password";
const done = () => new HttpResponse(null, { status: 204 });
const signedOut = () => problem(401, "INVALID_TOKEN");
const invalid = (path: string, message: string) =>
  HttpResponse.json(
    { errorCode: "VALIDATION_FAILED", errors: [{ path, message }] },
    { status: 422 },
  );

const answer = (...answers: (() => Response)[]) => {
  const bodies: unknown[] = [];
  server.use(
    http.post(CONFIRM, async ({ request }) => {
      bodies.push(await request.json());
      return answers[Math.min(bodies.length, answers.length) - 1]?.() as HttpResponse<null>;
    }),
  );
  return bodies;
};
const open = async (address = "/reset-password?token=secret") => {
  const page = await renderApp(address);
  await screen.findByRole("heading", { name: "Choose a new password" });
  return page;
};
const password = () => screen.getByLabelText("New password");
const submit = () => userEvent.click(screen.getByRole("button", { name: "Set new password" }));

it("opening the link sends nothing and asks only for a password", async () => {
  const bodies = answer(done);
  const refreshes = answerRefresh(signedOut);
  await open();
  await new Promise((resolve) => setTimeout(resolve, 50));

  expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  expect(bodies).toHaveLength(0);
  expect(refreshes).toHaveLength(0);
});

it("sets the password, then asks for a sign-in with it", async () => {
  const bodies = answer(done);
  answerRefresh(signedOut);
  const { href, router } = await open();
  await userEvent.type(password(), `${PASSWORD}{Enter}`);

  expect(
    await screen.findByText("Your password is changed. Sign in with the new one."),
  ).toBeInTheDocument();
  expect(bodies).toEqual([{ token: "secret", password: PASSWORD }]);
  expect(href()).toBe("/sign-in");
  expect(router.history.length).toBe(1);
});

it("in a signed-in browser: ends the session and asks for a sign-in", async () => {
  answer(done);
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "t")), signedOut);
  const { session } = await open();
  await act(() => session.load());
  await userEvent.type(password(), `${PASSWORD}{Enter}`);

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(session.getState().status).toBe("signed-out");
});

it("keeps the token until a good password is sent", async () => {
  const bodies = answer(done);
  const { href } = await open();
  await userEvent.type(password(), "short{Enter}");

  await waitFor(() => expect(password()).toBeInvalid());
  expect(screen.getByText("Use at least 10 characters.")).toBeInTheDocument();
  expect(href()).toBe("/reset-password?token=secret");
  expect(bodies).toHaveLength(0);
});

it.each([
  ["AUTH_LINK_INVALID", () => problem(400, "AUTH_LINK_INVALID")],
  ["a link cut short", () => invalid("token", "Required")],
])("%s: says the link is no longer valid and leads to a new one", async (_name, refuse) => {
  answer(refuse);
  const { href } = await open();
  await userEvent.type(password(), `${PASSWORD}{Enter}`);
  expect(
    await screen.findByRole("heading", { name: "This link is no longer valid" }),
  ).toHaveFocus();
  expect(href()).toBe("/reset-password");
  await userEvent.click(screen.getByRole("link", { name: "Ask for a new one" }));

  expect(await screen.findByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
});

it("puts a refused password beside its field, not on the link", async () => {
  answer(() => invalid("password", "Too common"));
  await open();
  await userEvent.type(password(), `${PASSWORD}{Enter}`);

  expect(await screen.findByText("Too common")).toBeInTheDocument();
  await waitFor(() => expect(password()).toHaveFocus());
});

it.each([
  [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
  [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
  [() => problem(500, "INTERNAL"), "Something went wrong."],
])("can be sent again after another error, with the token gone (%#)", async (fail, message) => {
  const bodies = answer(fail, done);
  answerRefresh(signedOut);
  const { href } = await open();
  await userEvent.type(password(), `${PASSWORD}{Enter}`);
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(href()).toBe("/reset-password");
  await submit();

  expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual({ token: "secret", password: PASSWORD });
});

it("sends a token of digits as text", async () => {
  const bodies = answer(done);
  answerRefresh(signedOut);
  await open("/reset-password?token=12345");
  await userEvent.type(password(), `${PASSWORD}{Enter}`);

  await waitFor(() => expect(bodies).toEqual([{ token: "12345", password: PASSWORD }]));
});
