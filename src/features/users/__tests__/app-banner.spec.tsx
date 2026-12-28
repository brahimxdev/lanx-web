import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  Link,
  createRootRoute,
  createRouter,
  useRouterState,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient, session, useSession } from "@/shared/api/session";
import { problem, tokensFor, unverifiedTokensFor } from "@/shared/api/session/__tests__/support";
import { Toaster } from "@/shared/ui/toast";
import { API_URL, server } from "../../../../test/server";
import { AppBanner } from "..";

const App = () => {
  const state = useSession();
  const [isDismissed, setIsDismissed] = useState(false);
  const pathname = useRouterState({ select: ({ location }) => location.pathname });
  return state.status === "signed-in" ? (
    <main>
      <h1 tabIndex={-1}>Page</h1>
      <AppBanner
        key={pathname}
        user={state.user}
        isDismissed={isDismissed}
        onDismiss={() => setIsDismissed(true)}
      />
      <Link to="/settings">Other page</Link>
      <Toaster />
    </main>
  ) : null;
};

const answerMe = (answer: () => Response) => {
  const requests: Request[] = [];
  server.use(
    http.get(`${API_URL}/api/v1/me`, ({ request }) => {
      requests.push(request);
      return answer() as HttpResponse<null>;
    }),
  );
  return requests;
};
const open = async (tokens: ReturnType<typeof tokensFor>) => {
  session.start(tokens);
  const router = createRouter({
    routeTree: createRootRoute({ component: App, notFoundComponent: () => null }),
    history: createMemoryHistory({ initialEntries: ["/clients?page=2"] }),
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  );
  await screen.findByRole("heading", { name: "Page" });
};
const focusTab = () =>
  act(() => void document.dispatchEvent(new Event("visibilitychange", { bubbles: true })));
const link = () => screen.queryByRole("link", { name: "Verify email" });

beforeEach(() => queryClient.clear());

it("not verified: links to the code step, and back to this page", async () => {
  const requests = answerMe(() => problem(500, "INTERNAL"));
  await open(unverifiedTokensFor("user-1", "token"));

  expect(
    screen.getByText("Verify your email to send proposals and contracts."),
  ).toBeInTheDocument();
  expect(link()).toHaveAttribute("href", "/verify-email?redirectTo=%2Fclients%3Fpage%3D2");
  expect(requests).toHaveLength(0);
});

it("goes when the tab gets the focus after verifying elsewhere", async () => {
  const requests = answerMe(() => HttpResponse.json(tokensFor("user-1", "token").user));
  await open(unverifiedTokensFor("user-1", "token"));
  focusTab();

  await waitFor(() => expect(link()).not.toBeInTheDocument());
  focusTab();
  expect(requests).toHaveLength(1);
});

it("stays when the answer is an error or still not verified", async () => {
  const user = unverifiedTokensFor("user-1", "token").user;
  let answers = 0;
  const requests = answerMe(() => {
    answers += 1;
    return answers === 1 ? problem(500, "INTERNAL") : HttpResponse.json(user);
  });
  await open(unverifiedTokensFor("user-1", "token"));
  focusTab();
  await waitFor(() => expect(requests).toHaveLength(1));
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  focusTab();
  await waitFor(() => expect(requests).toHaveLength(2));

  expect(link()).toBeInTheDocument();
});

it("verified: shows nothing and asks nothing", async () => {
  const requests = answerMe(() => problem(500, "INTERNAL"));
  await open(tokensFor("user-1", "token"));
  focusTab();

  expect(link()).not.toBeInTheDocument();
  expect(requests).toHaveLength(0);
});

describe("the timezone banner", () => {
  const TEXT = "Your timezone is set to UTC. Use America/New York?";
  const inUtc = () => {
    const tokens = tokensFor("user-1", "token");
    return { ...tokens, user: { ...tokens.user, timezone: "UTC" } };
  };
  const answerUpdate = (answer: () => Response) => {
    const bodies: unknown[] = [];
    server.use(
      http.patch(`${API_URL}/api/v1/me`, async ({ request }) => {
        bodies.push(await request.json());
        return answer() as HttpResponse<null>;
      }),
    );
    return bodies;
  };

  beforeEach(() => {
    const options = new Intl.DateTimeFormat().resolvedOptions();
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      ...options,
      timeZone: "America/New_York",
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("Use it: sends only the timezone, goes, and moves the focus to the title", async () => {
    const saved = { ...inUtc().user, timezone: "America/New_York" };
    const bodies = answerUpdate(() => HttpResponse.json(saved));
    await open(inUtc());
    await userEvent.click(await screen.findByRole("button", { name: "Use it" }));

    await waitFor(() => expect(screen.queryByText(TEXT)).not.toBeInTheDocument());
    expect(bodies).toEqual([{ timezone: "America/New_York" }]);
    expect(screen.getByRole("heading", { name: "Page" })).toHaveFocus();
    expect((await screen.findAllByText("Timezone set to America/New York")).length).toBeGreaterThan(
      0,
    );
  });

  it("stays, and says so, when the timezone can't be saved", async () => {
    answerUpdate(() => problem(500, "INTERNAL"));
    await open(inUtc());
    await userEvent.click(await screen.findByRole("button", { name: "Use it" }));

    expect((await screen.findAllByText("Couldn’t set your timezone")).length).toBeGreaterThan(0);
    expect(screen.getByText(TEXT)).toBeInTheDocument();
  });

  it("Dismiss: stays away on other pages, and sends nothing", async () => {
    const bodies = answerUpdate(() => problem(500, "INTERNAL"));
    await open(inUtc());
    await userEvent.click(await screen.findByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText(TEXT)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Page" })).toHaveFocus();
    await userEvent.click(screen.getByRole("link", { name: "Other page" }));

    expect(screen.queryByText(TEXT)).not.toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });
});
