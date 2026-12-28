import { onlineManager } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SIGN_IN, answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { server } from "../../../../test/server";
import { renderFresh } from "./support";

afterEach(() => {
  vi.unstubAllEnvs();
  onlineManager.setOnline(true);
});

const open = (redirectTo?: string) =>
  renderFresh(({ SignInForm, SignedOutOnly }) => () => (
    <SignedOutOnly redirectTo={redirectTo}>
      <SignInForm redirectTo={redirectTo} />
    </SignedOutOnly>
  ));

const openSignedOut = async (redirectTo?: string) => {
  answerRefresh(() => problem(401, "INVALID_TOKEN"));
  const page = await open(redirectTo);
  await screen.findByRole("heading", { name: "Sign in" });
  return page;
};

const answerSignIn = (answer: () => Response) => {
  const requests: Request[] = [];
  server.use(
    http.post(SIGN_IN, ({ request }) => {
      requests.push(request);
      return answer() as HttpResponse<null>;
    }),
  );
  return requests;
};

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const submit = async () => {
  await userEvent.type(email(), "Ada@example.com");
  await userEvent.type(password(), "secret{Enter}");
};

describe("signing in", () => {
  it.each([
    ["/clients?page=2", "/clients?page=2"],
    [undefined, "/"],
    ["//evil.example", "/"],
  ])("with redirectTo %s goes to %s", async (redirectTo, expected) => {
    const requests = answerSignIn(() => HttpResponse.json(tokensFor("user-1", "token")));
    const { href } = await openSignedOut(redirectTo);
    await submit();

    await waitFor(() => expect(href()).toBe(expected));
    expect(requests).toHaveLength(1);
    expect(await requests[0]?.json()).toEqual({ email: "ada@example.com", password: "secret" });
  });

  it("sends and accepts cookies", async () => {
    answerSignIn(() => problem(401, "INVALID_CREDENTIALS"));
    await openSignedOut();
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    await submit();
    await screen.findByRole("alert");

    expect(fetchSpy.mock.calls[0]?.[0]).toMatchObject({ url: SIGN_IN, credentials: "include" });
    fetchSpy.mockRestore();
  });

  it("asks for both fields before sending anything", async () => {
    const requests = answerSignIn(() => problem(500, "INTERNAL"));
    await openSignedOut();
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(email()).toHaveFocus());
    expect(email()).toHaveAccessibleDescription("Enter your email.");
    expect(password()).toHaveAccessibleDescription("Enter your password.");
    expect(requests).toHaveLength(0);
  });

  it("lets a password manager fill the form", async () => {
    await openSignedOut();

    expect(email()).toHaveAttribute("autocomplete", "username");
    expect(password()).toHaveAttribute("autocomplete", "current-password");
  });
});

describe("errors", () => {
  const refuse = (status: number, errorCode: string, extra = {}, headers = {}) =>
    HttpResponse.json({ errorCode, detail: "API text", ...extra }, { status, headers });

  it.each([
    [
      "a wrong password",
      () => refuse(401, "INVALID_CREDENTIALS"),
      "That email and password don’t match. Try again, or reset your password.",
    ],
    [
      "too many attempts",
      () => refuse(429, "TOO_MANY_REQUESTS", {}, { "Retry-After": "600" }),
      "Too many attempts. Try again in 10 minutes.",
    ],
    ["a 503", () => refuse(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    ["no connection", () => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    [
      "anything else",
      () => refuse(500, "INTERNAL", { requestId: "req-1" }),
      "Something went wrong.Request ID: req-1",
    ],
  ])("%s: says so and keeps the email", async (_name, answer, message) => {
    answerSignIn(answer);
    await openSignedOut();
    await submit();

    expect((await screen.findByRole("alert")).textContent).toBe(message);
    expect(email()).toHaveValue("Ada@example.com");
  });

  it("puts the API's validation messages beside their fields", async () => {
    answerSignIn(() =>
      refuse(422, "VALIDATION_FAILED", { errors: [{ path: "email", message: "Bad email" }] }),
    );
    await openSignedOut();
    await submit();

    await waitFor(() => expect(email()).toHaveAccessibleDescription("Bad email"));
    expect(email()).toHaveFocus();
  });

  it("fails at once when the browser is offline", async () => {
    answerSignIn(() => HttpResponse.error());
    await openSignedOut();
    onlineManager.setOnline(false);
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Can’t reach Lanx.");
  });
});

describe("before the session is known", () => {
  it("offers Retry when Lanx can't be reached", async () => {
    answerRefresh(
      () => HttpResponse.error(),
      () => problem(401, "INVALID_TOKEN"),
    );
    await open();
    await screen.findByRole("heading", { name: "Can’t reach Lanx" });
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByLabelText("Email")).toBeInTheDocument();
  });
});

it("links to sign-up and keeps redirectTo", async () => {
  await openSignedOut("/clients");

  expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
    "href",
    "/sign-up?redirectTo=%2Fclients",
  );
});

describe("provider buttons", () => {
  it("link to each configured provider with the encoded path", async () => {
    await openSignedOut("/clients?name=Zoë");
    const links = screen.getAllByRole("link", { name: /^Continue with/ });

    expect(links.map((link) => link.textContent)).toEqual([
      "Continue with Google",
      "Continue with GitHub",
    ]);
    expect(links[0]).toHaveAttribute(
      "href",
      "http://api.test/api/v1/auth/oidc/google/login?redirectTo=%2Fclients%3Fname%3DZo%25C3%25AB",
    );
  });

  it("come before the form, named only by their text", async () => {
    await openSignedOut();
    for (const name of ["Continue with Google", "Continue with GitHub"]) {
      await userEvent.tab();
      const link = screen.getByRole("link", { name });
      expect(link).toHaveFocus();
      expect(within(link).queryByRole("img")).not.toBeInTheDocument();
    }
    await userEvent.tab();

    expect(screen.getByLabelText("Email")).toHaveFocus();
  });

  it("are hidden, with the line above them, when none is configured", async () => {
    vi.stubEnv("VITE_OIDC_PROVIDERS", "");
    await openSignedOut();

    expect(screen.queryByRole("link", { name: /^Continue with/ })).not.toBeInTheDocument();
    expect(screen.queryByText("or")).not.toBeInTheDocument();
    expect(screen.queryByText("or use email")).not.toBeInTheDocument();
  });
});
