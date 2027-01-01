import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { renderApp } from "../../../../test/app";

const CONFIRM = `${API_URL}/api/v1/auth/password-reset/confirm-code`;
const REQUEST = `${API_URL}/api/v1/auth/password-reset/request`;
const done = () => new HttpResponse(null, { status: 204 });
const sent = () => HttpResponse.json({ status: "sent_if_exists", detail: "" }, { status: 202 });
const signedOut = () => problem(401, "INVALID_TOKEN");
const DETAILS = { email: "ada@example.com", code: "407912", password: "new password" };

afterEach(() => {
  vi.useRealTimers();
});

const answer = (url: string, ...answers: (() => Response)[]) => {
  const bodies: unknown[] = [];
  server.use(
    http.post(url, async ({ request }) => {
      bodies.push(await request.json());
      return answers[Math.min(bodies.length, answers.length) - 1]?.() as HttpResponse<null>;
    }),
  );
  return bodies;
};
const open = async (resetEmail?: string) => {
  const page = await renderApp("/forgot-password");
  await screen.findByRole("heading", { name: "Forgot your password?" });
  await act(() =>
    page.router.navigate({ to: "/reset-password", state: resetEmail ? { resetEmail } : {} }),
  );
  await screen.findByRole("heading", { name: "Choose a new password" });
  return page;
};
const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("New password");
const firstBox = () => screen.getByRole("textbox", { name: "Code" });
const typedCode = () =>
  screen
    .getAllByRole<HTMLInputElement>("textbox")
    .filter((box) => box !== email())
    .map(({ value }) => value)
    .join("");
const submit = () => userEvent.click(screen.getByRole("button", { name: "Set new password" }));
const fill = async (code = DETAILS.code) => {
  await userEvent.click(firstBox());
  await userEvent.keyboard(code);
  await userEvent.type(password(), DETAILS.password);
};
const resendButton = () => screen.getByRole("button", { name: "Send a new code" });

describe("setting the password", () => {
  it("sends it once, then asks for a sign-in with it", async () => {
    const bodies = answer(CONFIRM, done);
    answerRefresh(signedOut);
    const { href } = await open(DETAILS.email);
    await fill();
    expect(bodies).toHaveLength(0);
    await submit();

    expect(
      await screen.findByText("Your password is changed. Sign in with the new one."),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign in" })).toHaveFocus();
    expect(href()).toBe("/sign-in");
    expect(bodies).toEqual([DETAILS]);
  });

  it("in a signed-in browser: ends the session and asks for a sign-in", async () => {
    answer(CONFIRM, done);
    const refreshes = answerRefresh(() => HttpResponse.json(tokensFor("user-1", "t")), signedOut);
    const { href, session } = await open(DETAILS.email);
    await act(() => session.load());
    expect(session.getState().status).toBe("signed-in");
    await fill();
    await submit();

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(session.getState().status).toBe("signed-out");
    expect(href()).toBe("/sign-in");
    expect(refreshes).toHaveLength(2);
  });

  it("starts with an empty email when none was passed on", async () => {
    const bodies = answer(CONFIRM, done);
    answerRefresh(signedOut);
    await open();
    expect(email()).toHaveValue("");
    await userEvent.type(email(), DETAILS.email);
    await fill();
    await submit();

    await screen.findByRole("heading", { name: "Sign in" });
    expect(bodies).toEqual([DETAILS]);
  });

  it("checks every field before sending anything", async () => {
    const bodies = answer(CONFIRM, done);
    await open();
    await submit();

    await waitFor(() => expect(email()).toHaveFocus());
    expect(email()).toHaveAccessibleDescription("Enter your email.");
    expect(screen.getByText("Enter all 6 digits.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 10 characters.")).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });
});

describe("errors", () => {
  it("a wrong code: empties the boxes, focuses the first and keeps the rest", async () => {
    const bodies = answer(CONFIRM, () => problem(400, "AUTH_CODE_INVALID"), done);
    answerRefresh(signedOut);
    await open(DETAILS.email);
    await fill("111111");
    await submit();

    expect(
      await screen.findByText(
        "This code is wrong or has expired. Check the latest email, or ask for a new code.",
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(firstBox()).toHaveFocus());
    expect(typedCode()).toBe("");
    expect(email()).toHaveValue(DETAILS.email);
    expect(password()).toHaveValue(DETAILS.password);
    await userEvent.keyboard(DETAILS.code);
    await submit();

    await screen.findByRole("heading", { name: "Sign in" });
    expect(bodies).toEqual([{ ...DETAILS, code: "111111" }, DETAILS]);
  });

  it("puts the API's validation message beside its field", async () => {
    answer(CONFIRM, () =>
      HttpResponse.json(
        { errorCode: "VALIDATION_FAILED", errors: [{ path: "password", message: "Too common" }] },
        { status: 422 },
      ),
    );
    await open(DETAILS.email);
    await fill();
    await submit();

    expect(await screen.findByText("Too common")).toBeInTheDocument();
    await waitFor(() => expect(password()).toHaveFocus());
  });

  it.each([
    [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
    [() => problem(500, "INTERNAL"), "Something went wrong."],
  ])("another error keeps everything, to be sent again (%#)", async (fail, message) => {
    answer(CONFIRM, fail, done);
    answerRefresh(signedOut);
    await open(DETAILS.email);
    await fill();
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(typedCode()).toBe(DETAILS.code);
    await submit();

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("a new code", () => {
  it("goes to the email in the field, every 60 seconds", async () => {
    const bodies = answer(REQUEST, sent);
    await open("Other@example.com");
    await fill("111");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(resendButton());

    expect(await screen.findByText("Sent. Check your spam folder too.")).toBeInTheDocument();
    expect(typedCode()).toBe("");
    expect(resendButton()).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(resendButton());
    await act(() => vi.advanceTimersByTimeAsync(61_000));
    expect(resendButton()).not.toHaveAttribute("aria-disabled", "true");
    expect(bodies).toEqual([{ email: "other@example.com" }]);
    fireEvent.click(resendButton());

    await waitFor(() => expect(bodies).toHaveLength(2));
  });

  it("needs an email first", async () => {
    const bodies = answer(REQUEST, sent);
    await open();
    await userEvent.click(resendButton());

    await waitFor(() => expect(email()).toHaveFocus());
    expect(email()).toHaveAccessibleDescription("Enter your email.");
    expect(screen.queryByText("Enter all 6 digits.")).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it("says when there were too many, without starting the wait", async () => {
    answer(REQUEST, () => problem(429, "TOO_MANY_REQUESTS"));
    await open(DETAILS.email);
    await userEvent.click(resendButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts.");
    expect(resendButton()).toHaveTextContent(/^Send a new code$/);
  });
});
