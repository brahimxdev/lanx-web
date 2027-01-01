import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderApp } from "../../../../test/app";
import { COUNTRIES, answerBusiness, answerReference } from "../../../../test/business";
import { CLIENTS, aClient, answerClients } from "../../../../test/clients";
import { server } from "../../../../test/server";

const HARBOUR = aClient({
  firstName: "Daniel",
  lastName: "Reyes",
  phone: "+1 415 555 0134",
  addressLine1: "18 Pier Street",
  city: "Lagos",
  postalCode: "101241",
  country: "NG",
  taxId: "TAX-1",
  notes: "Call on Thursday.\n<b>Not</b> before noon.",
});
const ARCHIVED = aClient({ ...HARBOUR, status: "archived" });
const ONE = `${CLIENTS}/client-1`;
const EMAIL_IN_USE =
  "Another active client uses this email. Change this client’s email, then restore them.";

beforeEach(() => {
  answerBusiness();
  answerReference();
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));
});

const title = (name = "Harbour Coffee Co.") => screen.findByRole("heading", { level: 1, name });
const open = async () => {
  const app = await renderApp("/clients/client-1");
  await title();
  return app;
};
const button = (name: string) => screen.findByRole("button", { name });
const press = async (name: string) => userEvent.click(await button(name));
const valueOf = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling;
// Base UI hides an urgent toast from the tree, and announces a copy of it.
const errorToast = () => screen.findByRole("alertdialog", { hidden: true });
const main = () => screen.getByRole("main");

const failure = (status: number, errorCode: string) => () =>
  HttpResponse.json(
    { errorCode, detail: "Words of the API", requestId: "req-1" },
    { status, headers: { "Retry-After": "120" } },
  );

describe("details", () => {
  it("shows what is known about an active client", async () => {
    answerClients([HARBOUR]);
    await open();

    expect(screen.getByText("Daniel Reyes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: HARBOUR.email })).toHaveAttribute(
      "href",
      `mailto:${HARBOUR.email}`,
    );
    expect(screen.getByRole("link", { name: "+1 415 555 0134" })).toHaveAttribute(
      "href",
      "tel:+14155550134",
    );
    await waitFor(() =>
      expect(valueOf("Address")?.textContent).toBe("18 Pier Street\nLagos, 101241\nNigeria"),
    );
    expect(valueOf("Tax ID")).toHaveTextContent("TAX-1");
    expect(valueOf("Added")).toHaveTextContent("12 Dec 2026");
    expect(within(main()).queryByText("Archived")).not.toBeInTheDocument();
    expect(await button("Archive")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Restore" })).not.toBeInTheDocument();
  });

  it("shows an archived client with a badge outside the title", async () => {
    answerClients([ARCHIVED]);
    await open();

    expect((await title()).textContent).toBe("Harbour Coffee Co.");
    expect(within(main()).getByText("Archived")).toBeInTheDocument();
    expect(await button("Restore")).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
  });

  it("says what is empty", async () => {
    answerClients([aClient()]);
    await open();

    for (const label of ["Phone", "Address", "Tax ID"]) {
      expect(valueOf(label)).toHaveTextContent(/^Not set$/);
    }
    expect(screen.getByText("No notes yet.")).toBeInTheDocument();
  });

  it("keeps the line breaks of notes, and shows HTML as text", async () => {
    answerClients([HARBOUR]);
    await open();
    const notes = screen.getByText(/Call on Thursday/);

    expect(notes.textContent).toBe(HARBOUR.notes);
    expect(notes).toHaveClass("whitespace-pre-line");
    expect(notes.querySelector("b")).toBeNull();
  });

  it("doesn't link a phone that isn't a number", async () => {
    answerClients([aClient({ phone: "ask Dan" })]);
    await open();

    expect(valueOf("Phone")).toHaveTextContent("ask Dan");
    expect(screen.queryByRole("link", { name: "ask Dan" })).not.toBeInTheDocument();
  });

  it("dates the client in the user's timezone", async () => {
    answerClients([aClient({ createdAt: "2026-12-12T23:30:00.000Z" })]);
    await open();

    expect(valueOf("Added")).toHaveTextContent("13 Dec 2026");
  });

  it("shows the country's code when countries fail to load", async () => {
    let asked = 0;
    server.use(
      http.get(COUNTRIES, () => {
        asked += 1;
        return problem(500, "INTERNAL");
      }),
    );
    answerClients([HARBOUR]);
    await open();
    await waitFor(() => expect(asked).toBe(1));

    expect(valueOf("Address")?.textContent).toBe("18 Pier Street\nLagos, 101241\nNG");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("archive and restore", () => {
  it("archives without asking, and the client leaves the Active list", async () => {
    const other = aClient({ id: "client-2", companyName: "Ada", displayName: "Ada" });
    const sent = answerClients([HARBOUR, other]);
    const { router } = await renderApp("/clients");
    await userEvent.click(await screen.findByRole("link", { name: "Harbour Coffee Co." }));
    await title();
    await press("Archive");

    expect(await screen.findByText("Client archived")).toBeInTheDocument();
    expect(screen.getByText("You can’t use them on new documents.")).toBeInTheDocument();
    expect(within(main()).getByText("Archived")).toBeInTheDocument();
    expect(await button("Restore")).toBeEnabled();
    expect(await title()).toHaveFocus();
    expect(sent.filter(({ method }) => method === "POST")).toMatchObject([
      { path: "/client-1/archive" },
    ]);

    act(() => router.history.back());
    await screen.findByRole("link", { name: "Ada" });
    await waitFor(() =>
      expect(screen.queryByRole("link", { name: "Harbour Coffee Co." })).not.toBeInTheDocument(),
    );
  });

  it("restores", async () => {
    answerClients([ARCHIVED]);
    await open();
    await press("Restore");

    expect(await screen.findByText("Client restored")).toBeInTheDocument();
    expect(within(main()).queryByText("Archived")).not.toBeInTheDocument();
    expect(await button("Archive")).toBeEnabled();
    expect(await title()).toHaveFocus();
  });

  it("is off and keeps the focus while it runs", async () => {
    const sent = answerClients([HARBOUR]);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post(`${ONE}/archive`, async () => {
        await held;
        return undefined;
      }),
    );
    await open();
    await press("Archive");
    const archive = await button("Archive");
    await waitFor(() => expect(archive).toHaveAttribute("aria-disabled", "true"));
    expect(archive).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await act(async () => release());
    await button("Restore");

    expect(sent.filter(({ method }) => method === "POST")).toHaveLength(1);
  });

  it("keeps the client archived when the email is in use, until the next try", async () => {
    answerClients([ARCHIVED]);
    server.use(http.post(`${ONE}/restore`, () => problem(409, "ALREADY_EXISTS"), { once: true }));
    await open();
    await press("Restore");

    expect(await screen.findByText(EMAIL_IN_USE)).toBeInTheDocument();
    expect(within(main()).getByText("Archived")).toBeInTheDocument();
    expect(await button("Restore")).toHaveFocus();
    await press("Restore");
    await button("Archive");

    expect(screen.queryByText(EMAIL_IN_USE)).not.toBeInTheDocument();
  });

  it("leads from the email in use to the form", async () => {
    answerClients([ARCHIVED]);
    server.use(http.post(`${ONE}/restore`, () => problem(409, "ALREADY_EXISTS")));
    const { href } = await open();
    await press("Restore");
    await userEvent.click(await screen.findByRole("link", { name: "Edit client" }));
    await title("Edit client");

    expect(href()).toBe("/clients/client-1/edit");
  });

  it.each([
    ["active", HARBOUR, ["Archive", "Edit"]],
    ["archived", ARCHIVED, ["Edit", "Restore"]],
  ])("puts the main action of an %s client last", async (_status, stored, names) => {
    answerClients([stored]);
    await open();
    const shown = within(main())
      .getAllByText(/^(Archive|Edit|Restore)$/)
      .map(({ textContent }) => textContent);

    expect(shown).toEqual(names);
  });

  const ACTIONS = [
    { action: "Archive", path: "archive", stored: HARBOUR },
    { action: "Restore", path: "restore", stored: ARCHIVED },
  ];

  describe.each(ACTIONS)("$action, when it fails", ({ action, path, stored }) => {
    it.each([
      ["a 429", failure(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again in 2 minutes."],
      ["a 503", failure(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
      ["no connection", () => HttpResponse.error(), "Can’t reach Lanx. Try again in a moment."],
      ["a 500", failure(500, "INTERNAL"), "Something went wrong."],
    ])("explains %s in a toast", async (name, answer, words) => {
      answerClients([stored]);
      server.use(http.post(`${ONE}/${path}`, answer));
      await open();
      await press(action);

      const shown = await errorToast();
      expect(shown).toHaveTextContent(words);
      expect(shown.textContent.includes("Request ID: req-1")).toBe(name !== "no connection");
      expect(await button(action)).toHaveFocus();
    });

    it.each([
      [404, "NOT_FOUND", ["This client no longer exists."]],
      [422, "VALIDATION_FAILED", []],
    ])("shows that the client is gone after a %i", async (status, code, toasts) => {
      answerClients([stored]);
      await open();
      server.use(
        http.post(`${ONE}/${path}`, () => problem(status, code)),
        http.get(ONE, () => problem(status, code)),
      );
      await press(action);
      await title("Client not found");

      const shown = screen.queryAllByRole("alertdialog", { hidden: true });
      expect(shown.map(({ textContent }) => textContent)).toEqual(toasts);
      expect(main()).toHaveFocus();
    });
  });
});

describe("a client that can't be shown", () => {
  it.each([
    ["an unknown id", "client-9", () => problem(404, "NOT_FOUND")],
    ["a malformed id", "abc", () => problem(422, "VALIDATION_FAILED")],
  ])("says so for %s, and leads to the list", async (_name, id, answer) => {
    answerClients([HARBOUR]);
    server.use(http.get(`${CLIENTS}/${id}`, answer));
    const { href } = await renderApp(`/clients/${id}`);
    await title("Client not found");
    await userEvent.click(screen.getByRole("link", { name: "Go to clients" }));
    await title("Clients");

    expect(href()).toBe("/clients");
  });

  it("shows a skeleton while it loads", async () => {
    answerClients([HARBOUR]);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get(ONE, async () => {
        await held;
        return undefined;
      }),
    );
    await renderApp("/clients/client-1");
    await waitFor(() => expect(within(main()).getByRole("status")).toHaveTextContent("Loading"));
    await act(async () => release());

    await title();
  });

  it.each([
    ["a 429", failure(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again in 2 minutes."],
    ["a 503", failure(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    ["a 500", failure(500, "INTERNAL"), "Something went wrong.Request ID: req-1"],
  ])("explains %s, and Retry loads the client", async (_name, answer, words) => {
    server.use(http.get(ONE, answer));
    await renderApp("/clients/client-1");
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    answerClients([HARBOUR]);
    await press("Retry");
    await title();

    expect(main()).toHaveFocus();
  });

  it("explains a lost connection after trying again by itself", async () => {
    server.use(http.get(ONE, () => HttpResponse.error()));
    await renderApp("/clients/client-1");

    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Can’t reach Lanx. Try again in a moment.",
    );
  }, 15_000);
});
