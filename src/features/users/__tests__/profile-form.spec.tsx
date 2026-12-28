import { QueryClientProvider } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { type User, queryClient, session, useSession } from "@/shared/api/session";
import { problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { Toaster } from "@/shared/ui/toast";
import { answerUpload, image } from "@/shared/upload/__tests__/support";
import { API_URL, server } from "../../../../test/server";
import { ProfileForm } from "..";

const tokens = tokensFor("user-1", "token");
const USER: User = { ...tokens.user, firstName: "Ada", lastName: "Obi" };

const Profile = () => {
  const state = useSession();
  return state.status === "signed-in" ? <ProfileForm user={state.user} /> : null;
};

const Layout = () => (
  <QueryClientProvider client={queryClient}>
    <Link to="/">Home</Link>
    <Outlet />
    <Toaster />
  </QueryClientProvider>
);

type Answer = (body: Partial<User>) => Response | Promise<Response>;

/** Saves what is sent, unless `answer` says otherwise. */
const answerUpdate = (...answers: Answer[]) => {
  const bodies: Partial<User>[] = [];
  let saved = USER;
  server.use(
    http.patch(`${API_URL}/api/v1/me`, async ({ request }) => {
      const body = (await request.json()) as Partial<User>;
      const answer = answers[bodies.length];
      bodies.push(body);
      if (answer) return (await answer(body)) as HttpResponse<null>;
      saved = { ...saved, ...body };
      if (body.avatarFileId !== undefined) {
        const url = body.avatarFileId === null ? null : `https://a.test/${body.avatarFileId}`;
        saved = { ...saved, avatarUrl: url };
      }
      return HttpResponse.json(saved);
    }),
  );
  return bodies;
};

const open = async (user: User = USER) => {
  session.start({ ...tokens, user });
  const root = createRootRoute({ component: Layout });
  const page = (path: string, component: () => ReactNode) =>
    createRoute({ getParentRoute: () => root, path, component });
  const router = createRouter({
    routeTree: root.addChildren([page("/", () => <h1>Home page</h1>), page("/profile", Profile)]),
    history: createMemoryHistory({ initialEntries: ["/profile"] }),
  });
  render(<RouterProvider router={router as never} />);
  await screen.findByLabelText("First name");
};

const first = () => screen.getByLabelText("First name");
const last = () => screen.getByLabelText("Last name (optional)");
const timezone = () => screen.getByRole("combobox", { name: "Timezone" });
const save = () => screen.getByRole("button", { name: "Save changes" });
const retype = async (field: HTMLElement, text: string) => {
  await userEvent.clear(field);
  await userEvent.type(field, text);
};
const expectSaved = async () =>
  expect((await screen.findAllByText("Changes saved")).length).toBeGreaterThan(0);

beforeEach(() => queryClient.clear());

describe("saving", () => {
  it("is off until something changes, also with Enter", async () => {
    const bodies = answerUpdate();
    await open();
    expect(save()).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(first(), "{Enter}");
    await userEvent.type(first(), "x");
    expect(save()).not.toHaveAttribute("aria-disabled", "true");
    await userEvent.type(first(), "{Backspace}");

    expect(save()).toHaveAttribute("aria-disabled", "true");
    expect(bodies).toHaveLength(0);
  });

  it("sends only what changed, updates the session, and keeps the focus", async () => {
    const bodies = answerUpdate();
    await open();
    await retype(first(), " Zoë ");
    await userEvent.click(save());
    await expectSaved();

    expect(bodies).toEqual([{ firstName: "Zoë" }]);
    expect(session.getState()).toMatchObject({ user: { firstName: "Zoë" } });
    expect(first()).toHaveValue("Zoë");
    expect(save()).toHaveAttribute("aria-disabled", "true");
    expect(save()).toHaveFocus();
  });

  it("sends a cleared last name as null, and the timezone chosen by its label", async () => {
    const bodies = answerUpdate();
    await open();
    await userEvent.clear(last());
    await retype(timezone(), "new york");
    await userEvent.click(await screen.findByRole("option", { name: "America/New York" }));
    await userEvent.click(save());
    await expectSaved();

    expect(bodies).toEqual([{ lastName: null, timezone: "America/New_York" }]);
  });

  it("keeps what is typed while a save runs, as a new change", async () => {
    let finish = () => {};
    const bodies = answerUpdate(
      (body) =>
        new Promise((resolve) => {
          finish = () => resolve(HttpResponse.json({ ...USER, ...body }));
        }),
    );
    await open();
    await retype(first(), "Zoë");
    await userEvent.click(save());
    await waitFor(() => expect(bodies).toHaveLength(1));
    await retype(last(), "Eze");
    finish();
    await expectSaved();

    expect(first()).toHaveValue("Zoë");
    expect(last()).toHaveValue("Eze");
    await waitFor(() => expect(save()).not.toHaveAttribute("aria-disabled", "true"));
    await userEvent.click(save());
    await waitFor(() => expect(bodies).toEqual([{ firstName: "Zoë" }, { lastName: "Eze" }]));
  });
});

describe("errors", () => {
  it("checks the fields before sending", async () => {
    const bodies = answerUpdate();
    await open();
    await userEvent.clear(first());
    await userEvent.clear(timezone());
    await userEvent.click(save());

    await waitFor(() => expect(first()).toHaveFocus());
    expect(first()).toHaveAccessibleDescription("Enter your first name.");
    expect(timezone()).toHaveAccessibleDescription(/Choose a timezone\./);
    expect(bodies).toHaveLength(0);
  });

  it("puts the API's messages beside their fields", async () => {
    answerUpdate(() =>
      HttpResponse.json(
        {
          errorCode: "VALIDATION_FAILED",
          detail: "",
          errors: [{ path: "timezone", message: "Refused" }],
        },
        { status: 422 },
      ),
    );
    await open();
    await retype(first(), "Zoë");
    await userEvent.click(save());

    await waitFor(() => expect(timezone()).toHaveFocus());
    expect(timezone()).toHaveAccessibleDescription(/Refused/);
    expect(first()).toHaveValue("Zoë");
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
    const bodies = answerUpdate(fail);
    await open();
    await retype(first(), "Zoë");
    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(first()).toHaveValue("Zoë");
    await userEvent.click(save());
    await expectSaved();

    expect(bodies).toEqual([{ firstName: "Zoë" }, { firstName: "Zoë" }]);
  });
});

describe("the photo", () => {
  const choose = () => userEvent.upload(screen.getByLabelText("Choose a photo"), image());

  it("is saved by itself, and leaves the form as it was", async () => {
    answerUpload();
    const bodies = answerUpdate();
    await open();
    await retype(first(), "Zoë");
    await choose();
    await userEvent.click(await screen.findByRole("button", { name: "Remove photo" }));
    expect(await screen.findByRole("button", { name: "Add a photo" })).toBeInTheDocument();

    expect(bodies).toEqual([{ avatarFileId: "file-1" }, { avatarFileId: null }]);
    expect(first()).toHaveValue("Zoë");
    expect(save()).not.toHaveAttribute("aria-disabled", "true");
  });

  it("doesn't turn Save on", async () => {
    answerUpload();
    answerUpdate();
    await open();
    await choose();
    await screen.findByRole("button", { name: "Remove photo" });

    expect(save()).toHaveAttribute("aria-disabled", "true");
  });

  it.each([
    ["FILE_NOT_READY", 409, "This image can’t be used. Choose it again."],
    ["FILE_ALREADY_ATTACHED", 409, "This image can’t be used. Choose it again."],
    ["FILE_PURPOSE_MISMATCH", 422, "This image can’t be used. Choose it again."],
    ["NOT_FOUND", 404, "This image is no longer available. Choose it again."],
  ])("says what is wrong when it can't be saved: %s", async (code, status, message) => {
    answerUpload();
    answerUpdate(() => problem(status, code));
    await open();
    await choose();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });
});

it("shows a timezone set elsewhere, and keeps what was typed", async () => {
  await open({ ...USER, timezone: "UTC" });
  await retype(first(), "Zoë");
  act(() => session.updateUser({ ...USER, timezone: "Africa/Lagos" }));

  await waitFor(() => expect(timezone()).toHaveValue("Africa/Lagos"));
  expect(first()).toHaveValue("Zoë");
});

it("asks before leaving with unsaved changes, but not after a save", async () => {
  answerUpdate();
  await open();
  await retype(first(), "Zoë");
  await userEvent.click(screen.getByRole("link", { name: "Home" }));
  expect(await screen.findByRole("dialog", { name: "Leave without saving?" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));
  await userEvent.click(save());
  await expectSaved();
  await userEvent.click(screen.getByRole("link", { name: "Home" }));

  expect(await screen.findByRole("heading", { name: "Home page" })).toBeInTheDocument();
});
