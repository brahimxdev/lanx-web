import { QueryClientProvider } from "@tanstack/react-query";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it } from "vitest";
import { queryClient, session, useSession } from "@/shared/api/session";
import { problem, tokensFor, unverifiedTokensFor } from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { AppBanner } from "..";

const App = () => {
  const state = useSession();
  return state.status === "signed-in" ? (
    <>
      <h1>Page</h1>
      <AppBanner user={state.user} />
    </>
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
