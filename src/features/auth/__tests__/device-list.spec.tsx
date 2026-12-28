import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { problem } from "@/shared/api/session/__tests__/support";
import { server } from "../../../../test/server";
import { DEVICES, PHONE, THIS, UNKNOWN, answerDevices, openSecurity } from "./security-support";

const section = () => within(screen.getByRole("region", { name: "Devices" }));
const rows = () => section().getAllByRole("listitem");
const names = () => rows().map((row) => row.querySelector("p")?.textContent);
const allOthers = () => screen.queryByRole("button", { name: "Sign out all other devices" });
const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const dialog = (name: string) => screen.findByRole("dialog", { name });
const confirm = async (name: string) =>
  userEvent.click(within(await dialog(name)).getByRole("button", { name: "Sign out" }));
const open = async () => {
  await openSecurity();
  await screen.findByText("Chrome on macOS");
};

describe("the list", () => {
  it("has the current device first, without a button, and times in the user's timezone", async () => {
    answerDevices(PHONE, UNKNOWN, THIS);
    await open();

    expect(names()).toEqual(["Chrome on macOS", "Safari on iOS", "Unknown device"]);
    const [first, second, third] = rows() as [HTMLElement, HTMLElement, HTMLElement];
    expect(within(first).getByText("This device")).toBeInTheDocument();
    expect(within(first).queryByRole("button")).not.toBeInTheDocument();
    expect(second).toHaveTextContent(
      "Active 26 Dec 2026, 21:05 · Google or GitHub · 105.112.8.201",
    );
    expect(third).toHaveTextContent(/Active 3 Dec 2026, 08:30 · Password(?! ·)/);
  });

  it("alone, doesn't offer to sign out the others", async () => {
    answerDevices(THIS);
    await open();

    expect(rows()).toHaveLength(1);
    expect(allOthers()).not.toBeInTheDocument();
  });

  it("shows that it is loading", async () => {
    server.use(http.get(DEVICES, () => new Promise<never>(() => undefined)));
    await openSecurity();

    expect(section().getByRole("status")).toHaveTextContent("Loading");
    expect(allOthers()).not.toBeInTheDocument();
  });

  it("offers Retry after a failure", async () => {
    server.use(http.get(DEVICES, () => problem(500, "INTERNAL")));
    await openSecurity();
    const retry = await screen.findByRole("button", { name: "Retry" });
    answerDevices(THIS);
    await userEvent.click(retry);

    expect(await screen.findByText("Chrome on macOS")).toBeInTheDocument();
  });
});

describe("signing out", () => {
  it("one device asks first, then removes it and moves the focus to the heading", async () => {
    const seen = answerDevices(THIS, PHONE, UNKNOWN);
    await open();
    await press("Sign out Safari on iOS");
    await dialog("Sign out Safari on iOS?");
    expect(seen.signedOut).toEqual([]);
    await confirm("Sign out Safari on iOS?");

    await waitFor(() => expect(names()).toEqual(["Chrome on macOS", "Unknown device"]));
    expect(seen.signedOut).toEqual(["phone"]);
    await waitFor(() => expect(screen.getByRole("heading", { name: "Devices" })).toHaveFocus());
    expect((await screen.findAllByText("Safari on iOS is signed out")).length).toBeGreaterThan(0);
  });

  it("all others leaves only this one", async () => {
    const seen = answerDevices(THIS, PHONE, UNKNOWN);
    await open();
    await press("Sign out all other devices");
    await confirm("Sign out all other devices?");

    await waitFor(() => expect(names()).toEqual(["Chrome on macOS"]));
    expect(seen.signedOut).toEqual(["others"]);
    expect(allOthers()).not.toBeInTheDocument();
  });

  it("Cancel changes nothing and gives the focus back", async () => {
    const seen = answerDevices(THIS, PHONE);
    await open();
    await press("Sign out Safari on iOS");
    await dialog("Sign out Safari on iOS?");
    await press("Cancel");

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Sign out Safari on iOS" })).toHaveFocus(),
    );
    expect(seen.signedOut).toEqual([]);
  });

  it("a device that is already signed out isn't an error", async () => {
    answerDevices(THIS, PHONE);
    await open();
    answerDevices(THIS);
    server.use(http.delete(`${DEVICES}/:id`, () => problem(404, "NOT_FOUND")));
    await press("Sign out Safari on iOS");
    await confirm("Sign out Safari on iOS?");

    await waitFor(() => expect(names()).toEqual(["Chrome on macOS"]));
    expect(
      screen.queryByRole("dialog", { name: "Sign out Safari on iOS?" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [() => problem(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again later."],
    [() => problem(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    [() => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
    [() => problem(500, "INTERNAL"), "Something went wrong."],
  ])("a failure stays in the dialog, to be tried again (%#)", async (fail, message) => {
    answerDevices(THIS, PHONE);
    server.use(http.delete(`${DEVICES}/:id`, () => fail() as HttpResponse<null>, { once: true }));
    await open();
    await press("Sign out Safari on iOS");
    await confirm("Sign out Safari on iOS?");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    await confirm("Sign out Safari on iOS?");

    await waitFor(() => expect(names()).toEqual(["Chrome on macOS"]));
  });

  it("the error is gone when another device is asked about", async () => {
    answerDevices(THIS, PHONE, UNKNOWN);
    server.use(http.delete(`${DEVICES}/:id`, () => problem(500, "INTERNAL"), { once: true }));
    await open();
    await press("Sign out Safari on iOS");
    await confirm("Sign out Safari on iOS?");
    await screen.findByRole("alert");
    await press("Cancel");
    await press("Sign out Unknown device");
    await dialog("Sign out Unknown device?");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
