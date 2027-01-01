import { RouterProvider, createMemoryHistory } from "@tanstack/react-router";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SIGN_IN,
  answerRefresh,
  problem,
  tokensFor,
  unverifiedTokensFor,
} from "@/shared/api/session/__tests__/support";
import { BUSINESS, answerBusiness, answerReference } from "../../../test/business";
import { aClient, answerClients } from "../../../test/clients";
import { API_URL, server } from "../../../test/server";

beforeEach(() => {
  answerBusiness();
  answerReference();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  // The session is one per page load, so each test loads the app afresh.
  vi.resetModules();
});

const open = async (path: string) => {
  const { createAppRouter } = await import("@/router");
  const { session } = await import("@/shared/api/session");
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  render(<RouterProvider router={router} />);
  return { router, session };
};

const signedIn = (userId = "user-1") => HttpResponse.json(tokensFor(userId, "token"));
const signedOut = () => problem(401, "INVALID_TOKEN");
const homeHeading = () => screen.findByRole("heading", { name: "Home" });

describe("session states", () => {
  it("loading: a blank shell, then a spinner after 300 ms", async () => {
    answerRefresh(() => new Promise<Response>(() => undefined));
    await open("/");
    expect(await screen.findByRole("main")).toHaveTextContent("");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(await screen.findByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("signed in: the app", async () => {
    answerRefresh(() => signedIn());
    await open("/");

    expect(await homeHeading()).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(screen.getByText("user-1@example.com")).toBeInTheDocument();
  });

  it("signed out: sign-in, keeping the address asked for", async () => {
    answerRefresh(signedOut);
    const { router } = await open("/?tab=a#b");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/sign-in");
    expect(router.state.location.search).toEqual({ redirectTo: "/?tab=a#b" });
  });

  it.each([
    ["a network failure", () => HttpResponse.error()],
    ["a 503", () => problem(503, "UNAVAILABLE")],
  ])("unavailable after %s: Retry loads the app", async (_name, failure) => {
    answerRefresh(failure, () => signedIn());
    await open("/");
    expect(await screen.findByRole("heading", { name: "Can’t reach Lanx" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await homeHeading()).toBeInTheDocument();
  });
});

describe("changes while signed in", () => {
  it("goes to sign-in when the session ends", async () => {
    answerRefresh(() => signedIn(), signedOut);
    const { session } = await open("/");
    await homeHeading();
    await act(() => session.refresh());

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByText("user-1@example.com")).not.toBeInTheDocument();
  });

  it("replaces the whole shell for another user, but not for the same one", async () => {
    answerRefresh(() => signedIn());
    const { session } = await open("/");
    const heading = await homeHeading();
    act(() => session.start(tokensFor("user-1", "token-2")));
    expect(await homeHeading()).toBe(heading);
    act(() => session.start(tokensFor("user-2", "token-3")));

    expect(await homeHeading()).not.toBe(heading);
    expect(screen.getByText("user-2@example.com")).toBeInTheDocument();
  });
});

describe("returning after sign-in", () => {
  it("goes back to the page asked for", async () => {
    answerRefresh(signedOut);
    const { router, session } = await open("/?tab=a");
    await screen.findByRole("heading", { name: "Sign in" });
    act(() => session.start(tokensFor("user-1", "token")));

    expect(await homeHeading()).toBeInTheDocument();
    expect(router.state.location.href).toBe("/?tab=a");
  });

  it("signs in with the form, then goes to the page asked for", async () => {
    answerRefresh(signedOut);
    server.use(http.post(SIGN_IN, () => signedIn()));
    const { router } = await open("/?tab=a");
    await userEvent.type(await screen.findByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret{Enter}");

    expect(await homeHeading()).toBeInTheDocument();
    expect(router.state.location.href).toBe("/?tab=a");
  });

  it("never shows the form to a signed-in user who reloads", async () => {
    let finish = () => {};
    answerRefresh(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(signedIn());
        }),
    );
    await open("/sign-in");
    const seen: string[] = [];
    const observer = new MutationObserver(() => seen.push(document.body.textContent));
    observer.observe(document.body, { childList: true, subtree: true });
    expect(await screen.findByRole("status")).toHaveTextContent("Loading");
    finish();

    expect(await homeHeading()).toBeInTheDocument();
    observer.disconnect();
    expect(seen.filter((text) => text.includes("Password"))).toEqual([]);
  });

  it("goes from a provider's callback to the page asked for", async () => {
    answerRefresh(() => signedIn());
    const { router } = await open("/auth/callback?redirectTo=%2F%3Ftab%3Da");

    expect(await homeHeading()).toBeInTheDocument();
    expect(router.state.location.href).toBe("/?tab=a");
  });

  it.each(["error=1", "error=", "error=%3Cscript%3E", "error=true"])(
    "shows the general error for ?%s without asking for a session",
    async (search) => {
      const refreshes = answerRefresh(() => signedIn());
      await open(`/auth/callback?${search}`);

      expect(await screen.findByText("Signing in didn’t work. Try again.")).toBeInTheDocument();
      expect(refreshes).toHaveLength(0);
    },
  );

  it.each(["//evil.example", "https://evil.example", "/\\evil.example"])(
    "goes to / instead of %s",
    async (address) => {
      answerRefresh(() => signedIn());
      const { router } = await open(`/sign-in?redirectTo=${encodeURIComponent(address)}`);

      expect(await homeHeading()).toBeInTheDocument();
      expect(router.state.location.href).toBe("/");
    },
  );
});

describe("signing up", () => {
  const signUp = async () => {
    answerRefresh(signedOut);
    server.use(
      http.post(`${API_URL}/api/v1/auth/sign-up`, () =>
        HttpResponse.json({ status: "pending_verification", detail: "" }, { status: 202 }),
      ),
      http.post(SIGN_IN, () => HttpResponse.json(unverifiedTokensFor("user-1", "token"))),
    );
    const { router } = await open("/?tab=a");
    await userEvent.click(await screen.findByRole("link", { name: "Create an account" }));
    await userEvent.type(await screen.findByLabelText("First name"), "Ada");
    await userEvent.type(screen.getByLabelText("Email"), "ada@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "correct horse{Enter}");
    await screen.findByRole("heading", { name: "Verify your email" });
    expect(router.state.location.search).toEqual({ setup: true, redirectTo: "/?tab=a" });
    return router;
  };

  it("leads through the code to the page asked for", async () => {
    server.use(
      http.post(`${API_URL}/api/v1/auth/email/verify-code`, () =>
        HttpResponse.json(tokensFor("user-1", "token").user),
      ),
    );
    const router = await signUp();
    await userEvent.click(screen.getByRole("textbox", { name: /Code/ }));
    await userEvent.keyboard("407912");
    await screen.findByRole("heading", { name: "Add your business details" });
    expect(router.state.location.search).toEqual({ setup: true, redirectTo: "/?tab=a" });
    expect(screen.queryByRole("navigation", { name: "Settings" })).not.toBeInTheDocument();
    await userEvent.type(await screen.findByLabelText("Business name"), "Okafor Studio");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));

    expect(await homeHeading()).toBeInTheDocument();
    expect(router.state.location.href).toBe("/?tab=a");
    expect(screen.queryByRole("link", { name: "Verify email" })).not.toBeInTheDocument();
  });

  it("shows the banner below the title after skipping both steps", async () => {
    await signUp();
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));
    await screen.findByLabelText("Business name");
    await userEvent.click(screen.getByRole("button", { name: "Skip for now" }));

    const heading = await homeHeading();
    const banner = screen.getByRole("link", { name: "Verify email" });
    expect(heading.compareDocumentPosition(banner)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("pages for anyone", () => {
  it("shows not found without asking for a session", async () => {
    const refreshes = answerRefresh(signedOut);
    await open("/nowhere");

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute("href", "/");
    expect(refreshes).toHaveLength(0);
  });

  it("shows an unexpected error with its request id", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    answerRefresh(() => signedIn());
    const { ApiError } = await import("@/shared/api/api-error");
    vi.doMock("@/shared/ui/empty-state", () => ({
      EmptyState: () => {
        throw new ApiError({
          status: 500,
          code: "INTERNAL",
          message: "secret detail",
          requestId: "req-9",
          retryAfterSeconds: null,
          fieldErrors: [],
          problems: [],
        });
      },
    }));
    await open("/");

    expect(await screen.findByRole("heading", { name: "Something went wrong" })).toBeVisible();
    expect(screen.getByText("Request ID: req-9")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reload page" })).toBeInTheDocument();
    vi.doUnmock("@/shared/ui/empty-state");
  });
});

describe("the menu", () => {
  it.each(["/clients", "/clients/new", "/clients/client-1", "/clients/client-1/edit"])(
    "marks Clients as current on %s",
    async (path) => {
      answerClients([aClient()]);
      answerRefresh(() => signedIn());
      await open(path);
      const menu = within(await screen.findByRole("navigation", { name: "Main" }));

      expect(menu.getByRole("link", { name: "Clients" })).toHaveAttribute("aria-current", "page");
      expect(menu.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    },
  );
});

describe("settings", () => {
  it("opens on the profile", async () => {
    answerRefresh(() => signedIn());
    const { router } = await open("/settings");

    expect(await screen.findByLabelText("First name")).toHaveValue("Ada");
    expect(router.state.location.pathname).toBe("/settings/profile");
    expect(screen.getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
  });

  it("shows the business name in the account menu after a save", async () => {
    answerRefresh(() => signedIn());
    await open("/settings/business");
    const account = await screen.findByRole("button", { name: /^Account:/ });
    expect(account).toHaveTextContent("user-1@example.com");
    await userEvent.type(await screen.findByLabelText("Business name"), "Okafor Studio{Enter}");

    await waitFor(() => expect(account).toHaveTextContent("Okafor Studio"));
    expect(screen.getByRole("link", { name: "Business" })).toHaveAttribute("aria-current", "page");
  });

  it("works with the email in the menu when the business details can't be read", async () => {
    let reads = 0;
    server.use(
      http.get(BUSINESS, () => {
        reads += 1;
        return problem(500, "INTERNAL");
      }),
    );
    answerRefresh(() => signedIn());
    await open("/");

    expect(await homeHeading()).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(1));
    expect(screen.getByText("user-1@example.com")).toBeInTheDocument();
  });

  it("opens the setup step again after a reload, also through sign-in", async () => {
    answerRefresh(signedOut);
    const { router, session } = await open(
      "/settings/business?setup=true&redirectTo=%2F%3Ftab%3Da",
    );
    await screen.findByRole("heading", { name: "Sign in" });
    act(() => session.start(tokensFor("user-1", "token")));
    await screen.findByRole("heading", { name: "Add your business details" });

    expect(router.state.location.search).toEqual({ setup: true, redirectTo: "/?tab=a" });
  });

  it("signed out: sign-in, then back to the profile", async () => {
    answerRefresh(signedOut);
    const { session } = await open("/settings/profile");
    await screen.findByRole("heading", { name: "Sign in" });
    act(() => session.start(tokensFor("user-1", "token")));

    expect(await screen.findByLabelText("First name")).toHaveValue("Ada");
  });
});
