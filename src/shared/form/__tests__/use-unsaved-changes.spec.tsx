import {
  Navigate,
  Outlet,
  RouterProvider,
  createBrowserHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { session, useSession } from "@/shared/api/session";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { useUnsavedChanges } from "../use-unsaved-changes";

const Editor = ({ onSave }: { readonly onSave: () => void }) => {
  const [text, setText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const prompt = useUnsavedChanges({ isDirty: text !== "", isSaving });
  return (
    <>
      <input aria-label="Name" value={text} onChange={(event) => setText(event.target.value)} />
      <button
        type="button"
        onClick={() => {
          setIsSaving(true);
          setTimeout(onSave);
        }}
      >
        Save and go
      </button>
      <button type="button" onClick={() => setText("")}>
        Saved
      </button>
      {prompt}
    </>
  );
};

const open = async () => {
  window.history.replaceState(null, "", "/edit");
  const root = createRootRoute({ component: Outlet });
  const EditPage = () => {
    const { status } = useSession();
    return status === "signed-out" ? (
      <Navigate to={"/other" as string} />
    ) : (
      <Editor onSave={() => void go("/other")} />
    );
  };
  const edit = createRoute({
    getParentRoute: () => root,
    path: "/edit",
    component: EditPage,
  });
  const other = createRoute({
    getParentRoute: () => root,
    path: "/other",
    component: () => <h1>Other</h1>,
  });
  const history = createBrowserHistory();
  const router = createRouter({ routeTree: root.addChildren([edit, other]), history });
  const go = (to: string) => router.navigate({ to });
  histories.push(history);
  render(<RouterProvider router={router as never} />);
  await screen.findByRole("textbox", { name: "Name" });
  return { router, go };
};

const histories: { destroy: () => void }[] = [];
const type = () => userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Ada");
const dialog = () => screen.findByRole("dialog", { name: "Leave without saving?" });
const other = () => screen.findByRole("heading", { name: "Other" });
const leavingIsStopped = () =>
  !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

beforeEach(() => {
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  session.start(tokensFor("user-1", "token"));
});

afterEach(() => {
  for (const history of histories.splice(0)) history.destroy();
});

describe("with unsaved changes", () => {
  it("asks first, and stays when told to", async () => {
    const { go, router } = await open();
    await type();
    act(() => void go("/other"));
    await dialog();
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/edit");
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Ada");
  });

  it("stays on Escape, then asks again", async () => {
    const { go } = await open();
    await type();
    act(() => void go("/other"));
    await dialog();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    act(() => void go("/other"));

    expect(await dialog()).toBeInTheDocument();
  });

  it("leaves when confirmed", async () => {
    const { go } = await open();
    await type();
    act(() => void go("/other"));
    await dialog();
    await userEvent.click(screen.getByRole("button", { name: "Leave" }));

    expect(await other()).toBeInTheDocument();
  });

  it("asks before the tab closes", async () => {
    await open();
    expect(leavingIsStopped()).toBe(false);
    await type();

    expect(leavingIsStopped()).toBe(true);
  });

  it("doesn't ask when only the search changes", async () => {
    const { router, go } = await open();
    await type();
    await act(() => go("/edit?tab=a"));

    expect(router.state.location.href).toBe("/edit?tab=a");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("with nothing to lose", () => {
  it("doesn't ask when nothing changed", async () => {
    const { go } = await open();
    act(() => void go("/other"));

    expect(await other()).toBeInTheDocument();
  });

  it("doesn't ask when a save leaves the page", async () => {
    await open();
    await type();
    await userEvent.click(screen.getByRole("button", { name: "Save and go" }));
    expect(await other()).toBeInTheDocument();
  });

  it("doesn't ask after a save that stays on the page", async () => {
    const { go } = await open();
    await type();
    await userEvent.click(screen.getByRole("button", { name: "Saved" }));
    expect(leavingIsStopped()).toBe(false);
    act(() => void go("/other"));

    expect(await other()).toBeInTheDocument();
  });

  it("doesn't stand in the way when the session ends", async () => {
    answerRefresh(() => problem(401, "INVALID_TOKEN"));
    await open();
    await type();
    await act(() => session.refresh());

    expect(await other()).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(leavingIsStopped()).toBe(false);
  });
});
