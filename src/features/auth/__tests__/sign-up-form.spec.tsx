import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import {
  SIGN_IN,
  answerRefresh,
  problem,
  tokensFor,
  unverifiedTokensFor,
} from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { renderFresh } from "./support";

const SIGN_UP = `${API_URL}/api/v1/auth/sign-up`;
const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
const DETAILS = {
  firstName: "Ada",
  lastName: null,
  email: "ada@example.com",
  password: "correct horse",
};

/** Answers in order, repeats the last answer, and keeps the bodies. */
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
const accepted = () =>
  HttpResponse.json({ status: "pending_verification", detail: "" }, { status: 202 });
const signedIn = () => HttpResponse.json(unverifiedTokensFor("user-1", "token"));
const refused = (path: string) =>
  HttpResponse.json(
    { errorCode: "VALIDATION_FAILED", detail: "", errors: [{ path, message: "Refused" }] },
    { status: 422 },
  );

const open = async (redirectTo?: string) => {
  answerRefresh(() => problem(401, "INVALID_TOKEN"));
  const page = await renderFresh(({ SignUpPage }) => () => <SignUpPage redirectTo={redirectTo} />);
  await screen.findByRole("heading", { name: "Create an account" });
  return page;
};
const submit = async () => {
  await userEvent.type(screen.getByLabelText("First name"), "Ada");
  await userEvent.type(screen.getByLabelText("Email"), "Ada@example.com");
  await userEvent.type(screen.getByLabelText("Password"), "correct horse{Enter}");
};

describe("signing up", () => {
  it.each([
    [undefined, "/verify-email?setup=true"],
    ["/clients?page=2", "/verify-email?setup=true&redirectTo=%2Fclients%3Fpage%3D2"],
  ])("with redirectTo %s signs in and goes to the code step", async (redirectTo, expected) => {
    const signUps = answer(SIGN_UP, accepted);
    const signIns = answer(SIGN_IN, signedIn);
    const { href } = await open(redirectTo);
    await submit();

    await waitFor(() => expect(href()).toBe(expected));
    expect(signUps).toEqual([{ ...DETAILS, timezone: TIMEZONE }]);
    expect(signIns).toEqual([{ email: DETAILS.email, password: DETAILS.password }]);
  });

  it("is sent once more without a timezone the API refuses", async () => {
    const signUps = answer(SIGN_UP, () => refused("timezone"), accepted);
    answer(SIGN_IN, signedIn);
    const { href } = await open();
    await submit();

    await waitFor(() => expect(href()).toBe("/verify-email?setup=true"));
    expect(signUps).toEqual([{ ...DETAILS, timezone: TIMEZONE }, DETAILS]);
  });

  it("lets a password manager fill and save the form", async () => {
    await open();

    expect(screen.getByLabelText("First name")).toHaveAttribute("autocomplete", "given-name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "new-password");
  });

  it("puts the provider links first, named only by their text", async () => {
    await open();
    for (const name of ["Continue with Google", "Continue with GitHub"]) {
      await userEvent.tab();
      const link = screen.getByRole("link", { name });
      expect(link).toHaveFocus();
      expect(within(link).queryByRole("img")).not.toBeInTheDocument();
    }
    await userEvent.tab();

    expect(screen.getByLabelText("First name")).toHaveFocus();
  });

  it("links to sign-in and keeps redirectTo", async () => {
    await open("/clients");

    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?redirectTo=%2Fclients",
    );
  });
});

describe("when the sign-in after it fails", () => {
  it.each([
    ["refused", () => problem(401, "INVALID_CREDENTIALS"), "Check your email to continue"],
    ["limited", () => problem(429, "TOO_MANY_REQUESTS"), "Your account is ready"],
    ["unavailable", () => problem(503, "SERVICE_UNAVAILABLE"), "Your account is ready"],
    ["unreachable", () => HttpResponse.error(), "Your account is ready"],
  ])(
    "%s: offers sign-in, then the code step, and no second sign-up",
    async (_name, fail, title) => {
      const signUps = answer(SIGN_UP, accepted);
      answer(SIGN_IN, fail);
      await open("/clients");
      await submit();

      expect(await screen.findByRole("heading", { name: title })).toHaveFocus();
      expect(document.body).not.toHaveTextContent(/exist|already/i);
      expect(screen.queryByRole("button", { name: "Create account" })).not.toBeInTheDocument();
      const link = screen.getByRole("link", { name: "Sign in" });
      const target = new URL((link as HTMLAnchorElement).href).searchParams.get("redirectTo");
      expect(target).toBe("/verify-email?setup=true&redirectTo=%2Fclients");
      expect(signUps).toHaveLength(1);
    },
  );
});

describe("errors", () => {
  it("asks for the required fields before sending anything", async () => {
    const signUps = answer(SIGN_UP, accepted);
    await open();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(screen.getByLabelText("First name")).toHaveFocus());
    expect(screen.getByLabelText("First name")).toHaveAccessibleDescription(
      "Enter your first name.",
    );
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      /Use at least 10 characters\./,
    );
    expect(signUps).toHaveLength(0);
  });

  it("puts the API's messages beside their fields", async () => {
    answer(SIGN_UP, () => refused("email"));
    await open();
    await submit();

    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveFocus());
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Refused");
  });

  it.each([
    [
      () =>
        HttpResponse.json(
          { errorCode: "TOO_MANY_REQUESTS" },
          { status: 429, headers: { "Retry-After": "600" } },
        ),
      "Too many attempts. Try again in 10 minutes.",
    ],
    [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    [() => problem(500, "INTERNAL"), "Something went wrong."],
  ])("keeps what was typed, and can be sent again (%#)", async (fail, message) => {
    const signUps = answer(SIGN_UP, fail, accepted);
    answer(SIGN_IN, signedIn);
    const { href } = await open();
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByLabelText("Email")).toHaveValue("Ada@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => expect(href()).toBe("/verify-email?setup=true"));
    expect(signUps).toHaveLength(2);
  });
});

it("sends a signed-in visitor to redirectTo, not to the code step", async () => {
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token")));
  const { href } = await renderFresh(({ SignUpPage }) => () => (
    <SignUpPage redirectTo="/clients" />
  ));

  await waitFor(() => expect(href()).toBe("/clients"));
});
