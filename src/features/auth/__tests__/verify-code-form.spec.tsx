import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  answerRefresh,
  problem,
  tokensFor,
  unverifiedTokensFor,
} from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { renderFresh } from "./support";

const VERIFY = `${API_URL}/api/v1/auth/email/verify-code`;
const RESEND = `${API_URL}/api/v1/auth/email/verification`;
const ME = `${API_URL}/api/v1/me`;
const verified = () => HttpResponse.json(tokensFor("user-1", "token").user);

afterEach(() => {
  vi.useRealTimers();
});

const render = (redirectTo?: string, isSetup = false) =>
  renderFresh(({ VerifyEmailPage }) => () => (
    <VerifyEmailPage token={undefined} isSetup={isSetup} redirectTo={redirectTo} />
  ));
const open = async (redirectTo?: string, isSetup = false) => {
  answerRefresh(() => HttpResponse.json(unverifiedTokensFor("user-1", "token")));
  const page = await render(redirectTo, isSetup);
  await screen.findByRole("heading", { name: "Verify your email" });
  return page;
};
const answerCode = (...answers: (() => Response | Promise<Response>)[]) => {
  const codes: unknown[] = [];
  server.use(
    http.post(VERIFY, async ({ request }) => {
      codes.push(await request.json());
      return (await answers[Math.min(codes.length, answers.length) - 1]?.()) as HttpResponse<null>;
    }),
  );
  return codes;
};
const boxes = () => screen.getAllByRole<HTMLInputElement>("textbox");
const typed = () =>
  boxes()
    .map(({ value }) => value)
    .join("");
const type = async (code: string) => {
  await userEvent.click(boxes()[0] as HTMLElement);
  await userEvent.keyboard(code);
};
const resendButton = () => screen.getByRole("button", { name: "Send a new code" });

describe("the code", () => {
  it.each([
    ["/clients", "/clients"],
    [undefined, "/"],
    ["//evil.example", "/"],
  ])("is sent once with its last digit, then goes on from %s to %s", async (redirectTo, end) => {
    const codes = answerCode(verified);
    const { href } = await open(redirectTo);
    expect(screen.getByText(/we sent to user-1@example\.com/)).toBeInTheDocument();
    await type("407912");

    await waitFor(() => expect(href()).toBe(end));
    expect(codes).toEqual([{ code: "407912" }]);
  });

  it("isn't sent before it has six digits", async () => {
    const codes = answerCode(verified);
    await open();
    await type("40791{Enter}");

    await waitFor(() => expect(boxes()[0]).toBeInvalid());
    expect(screen.getByText("Enter all 6 digits.")).toBeInTheDocument();
    expect(codes).toHaveLength(0);
  });

  it("when wrong: empties the boxes, focuses the first and can be typed again", async () => {
    const codes = answerCode(() => problem(400, "AUTH_CODE_INVALID"), verified);
    const { href } = await open();
    await type("111111");

    const message = await screen.findByText(/^This code is wrong or has expired\./);
    await waitFor(() => expect(boxes()[0]).toHaveFocus());
    expect(typed()).toBe("");
    await userEvent.keyboard("4");
    expect(message).not.toBeInTheDocument();
    expect(screen.queryByText("Enter all 6 digits.")).not.toBeInTheDocument();
    await userEvent.keyboard("07912");

    await waitFor(() => expect(href()).toBe("/"));
    expect(codes).toEqual([{ code: "111111" }, { code: "407912" }]);
  });

  it.each([
    [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
    [() => problem(500, "INTERNAL"), "Something went wrong."],
  ])("stays after another error, to be sent again (%#)", async (fail, message) => {
    answerCode(fail, verified);
    const { href } = await open();
    await type("407912");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(typed()).toBe("407912");
    await userEvent.click(screen.getByRole("button", { name: "Verify email" }));

    await waitFor(() => expect(href()).toBe("/"));
  });
});

describe("a new code", () => {
  it("can be asked for every 60 seconds", async () => {
    let sent = 0;
    server.use(
      http.post(RESEND, () => {
        sent += 1;
        return HttpResponse.json({ status: "verification_sent", detail: "" }, { status: 202 });
      }),
    );
    await open();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fireEvent.click(resendButton());

    expect(await screen.findByText("Sent. Check your spam folder too.")).toBeInTheDocument();
    expect(resendButton()).toHaveAttribute("aria-disabled", "true");
    expect(resendButton()).toHaveTextContent(/in (60|59) s/);
    fireEvent.click(resendButton());
    await act(() => vi.advanceTimersByTimeAsync(57_000));
    expect(resendButton()).toHaveAttribute("aria-disabled", "true");
    await act(() => vi.advanceTimersByTimeAsync(4_000));
    expect(resendButton()).not.toHaveAttribute("aria-disabled", "true");
    expect(resendButton()).toHaveTextContent(/^Send a new code$/);
    expect(sent).toBe(1);
    fireEvent.click(resendButton());

    await waitFor(() => expect(sent).toBe(2));
  });

  it("goes on when the email is already verified", async () => {
    server.use(
      http.post(RESEND, () => problem(409, "AUTH_EMAIL_ALREADY_VERIFIED")),
      http.get(ME, verified),
    );
    const { href } = await open("/clients");
    await userEvent.click(resendButton());

    await waitFor(() => expect(href()).toBe("/clients"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when there were too many, without starting the wait", async () => {
    server.use(
      http.post(RESEND, () =>
        HttpResponse.json(
          { errorCode: "TOO_MANY_REQUESTS" },
          { status: 429, headers: { "Retry-After": "300" } },
        ),
      ),
    );
    await open();
    await userEvent.click(resendButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Try again in 5 minutes.");
    expect(resendButton()).toHaveTextContent(/^Send a new code$/);
  });
});

describe("in setup", () => {
  const NEXT = "/settings/business?setup=true&redirectTo=%2Fclients";

  it("the code leads to the business details", async () => {
    answerCode(verified);
    const { href } = await open("/clients", true);
    await type("407912");

    await waitFor(() => expect(href()).toBe(NEXT));
  });

  it("so does skipping it", async () => {
    const { href } = await open("/clients", true);
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));

    await waitFor(() => expect(href()).toBe(NEXT));
  });
});

describe("other ways on", () => {
  it("Skip for now goes to redirectTo", async () => {
    const { href } = await open("/clients");
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));

    await waitFor(() => expect(href()).toBe("/clients"));
  });

  it("goes on by itself after verifying elsewhere, when it gets the focus", async () => {
    server.use(http.get(ME, verified));
    const { href } = await open("/clients");
    act(() => void document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));

    await waitFor(() => expect(href()).toBe("/clients"));
  });

  it("an answer from before the code was accepted doesn't undo it", async () => {
    let finish = () => {};
    let asked = false;
    server.use(
      http.get(ME, async () => {
        asked = true;
        await new Promise<void>((resolve) => {
          finish = resolve;
        });
        return HttpResponse.json(unverifiedTokensFor("user-1", "token").user);
      }),
    );
    answerCode(verified);
    const { href } = await open("/clients");
    const { session } = await import("@/shared/api/session");
    act(() => void document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
    await waitFor(() => expect(asked).toBe(true));
    await type("407912");
    await waitFor(() => expect(href()).toBe("/clients"));
    finish();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(session.getState()).toMatchObject({ user: { emailVerified: true } });
  });

  it("goes on at once when already verified", async () => {
    answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token")));
    const { href } = await render("/clients");

    await waitFor(() => expect(href()).toBe("/clients"));
  });

  it("signed out: goes to sign-in and comes back", async () => {
    answerRefresh(() => problem(401, "INVALID_TOKEN"));
    const { href } = await render();

    await waitFor(() => expect(href()).toBe("/sign-in?redirectTo=%2Fstart"));
  });

  it("offers Retry when Lanx can't be reached", async () => {
    answerRefresh(
      () => HttpResponse.error(),
      () => HttpResponse.json(unverifiedTokensFor("user-1", "token")),
    );
    await render();
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Verify your email" })).toBeInTheDocument();
  });
});
