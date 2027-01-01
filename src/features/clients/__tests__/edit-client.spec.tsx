import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderApp } from "../../../../test/app";
import { COUNTRIES, answerBusiness, answerReference } from "../../../../test/business";
import { CLIENTS, aClient, answerClients } from "../../../../test/clients";
import { server } from "../../../../test/server";

const HARBOUR = aClient({ firstName: "Daniel", city: "Lagos", country: "NG", notes: "Call." });
const ONE = `${CLIENTS}/client-1`;
const EMAIL_USED = "You already have an active client with this email.";

beforeEach(() => {
  answerBusiness();
  answerReference();
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));
});

const title = (name = "Harbour Coffee Co.") => screen.findByRole("heading", { level: 1, name });
const open = async () => {
  const app = await renderApp("/clients/client-1/edit");
  await screen.findByLabelText("Company name");
  return app;
};
const field = (label: string) => screen.getByLabelText(label);
const country = () => screen.getByRole("combobox", { name: "Country" });
const prompt = () => screen.queryByRole("dialog", { name: "Leave without saving?" });
const retype = async (label: string, text: string) => {
  await userEvent.clear(field(label));
  await userEvent.type(field(label), text);
};
const save = () => screen.getByRole("button", { name: "Save changes" });
const press = () => userEvent.click(save());
const patches = (sent: ReturnType<typeof answerClients>) =>
  sent.filter(({ method }) => method === "PATCH").map(({ body }) => body);

describe("saving", () => {
  it("sends only what changed, null for what was cleared, and shows the client", async () => {
    const sent = answerClients([HARBOUR]);
    const { href } = await open();
    await waitFor(() => expect(country()).toHaveValue("Nigeria"));
    expect(field("Private notes")).toHaveValue("Call.");
    await retype("City", "Accra");
    await userEvent.clear(field("Private notes"));
    await userEvent.clear(country());
    await press();

    expect(await title()).toHaveFocus();
    expect(href()).toBe("/clients/client-1");
    expect(screen.getByText("Changes saved")).toBeInTheDocument();
    expect(prompt()).not.toBeInTheDocument();
    expect(patches(sent)).toEqual([{ city: "Accra", notes: null, country: null }]);
  });

  it("is off when nothing changed", async () => {
    const sent = answerClients([HARBOUR]);
    await open();
    expect(save()).toHaveAttribute("aria-disabled", "true");
    await userEvent.type(field("City"), "{Enter}");
    await userEvent.type(field("City"), "x{Backspace}");

    expect(save()).toHaveAttribute("aria-disabled", "true");
    expect(patches(sent)).toEqual([]);
  });

  it("works for an archived client", async () => {
    const sent = answerClients([{ ...HARBOUR, status: "archived" }]);
    await open();
    await retype("Email", "new@harbour.example");
    await press();
    await title();

    expect(patches(sent)).toEqual([{ email: "new@harbour.example" }]);
    expect(within(screen.getByRole("main")).getByText("Archived")).toBeInTheDocument();
  });

  it("keeps the country when countries fail to load", async () => {
    server.use(http.get(COUNTRIES, () => problem(500, "INTERNAL")));
    const sent = answerClients([HARBOUR]);
    await open();
    await waitFor(() => expect(country()).toHaveAccessibleDescription("Couldn’t load the list."));
    await retype("City", "Accra");
    await press();
    await title();

    expect(patches(sent)).toEqual([{ city: "Accra" }]);
  });

  it("keeps what is typed when the client changes in the background", async () => {
    const sent = answerClients([HARBOUR]);
    await open();
    await retype("City", "Accra");
    answerClients([{ ...HARBOUR, city: "Abuja", taxId: "TAX-2" }]);
    const { queryClient } = await import("@/shared/api/session");
    await act(() => queryClient.invalidateQueries({ queryKey: ["clients", "detail"] }));

    await waitFor(() => expect(field("Tax ID")).toHaveValue("TAX-2"));
    expect(field("City")).toHaveValue("Accra");
    expect(save()).not.toHaveAttribute("aria-disabled", "true");
    expect(patches(sent)).toEqual([]);
  });
});

describe("errors", () => {
  it("shows a used email on the field and in the summary, and keeps what was typed", async () => {
    answerClients([HARBOUR]);
    server.use(http.patch(ONE, () => problem(409, "ALREADY_EXISTS")));
    const { href } = await open();
    await retype("Email", "used@harbour.example");
    await press();
    const summary = await screen.findByRole("region", { name: "Check these details" });

    expect(summary).toHaveTextContent(`Email: ${EMAIL_USED}`);
    expect(field("Email")).toHaveAccessibleDescription(new RegExp(EMAIL_USED));
    expect(field("Email")).toHaveValue("used@harbour.example");
    expect(href()).toBe("/clients/client-1/edit");
  });

  it("shows the API's messages beside their fields", async () => {
    answerClients([HARBOUR]);
    const errors = [{ path: "city", message: "Refused" }];
    server.use(
      http.patch(ONE, () =>
        HttpResponse.json({ errorCode: "VALIDATION_FAILED", errors }, { status: 422 }),
      ),
    );
    await open();
    await retype("City", "Accra");
    await press();

    await waitFor(() => expect(field("City")).toHaveAccessibleDescription("Refused"));
  });

  it.each([
    [404, "NOT_FOUND", "This client no longer exists."],
    [429, "TOO_MANY_REQUESTS", "Too many attempts. Try again in 2 minutes."],
    [503, "SERVICE_UNAVAILABLE", "Can’t reach Lanx. Try again in a moment."],
    [500, "INTERNAL", "Something went wrong.Request ID: req-1"],
    [0, "no connection", "Can’t reach Lanx. Try again in a moment."],
  ])("explains a %i %s, and keeps what was typed", async (status, errorCode, words) => {
    answerClients([HARBOUR]);
    server.use(
      http.patch(ONE, () =>
        status === 0
          ? HttpResponse.error()
          : HttpResponse.json(
              { errorCode, requestId: "req-1" },
              { status, headers: { "Retry-After": "120" } },
            ),
      ),
    );
    await open();
    await retype("City", "Accra");
    await press();

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(field("City")).toHaveValue("Accra");
  });
});

describe("loading", () => {
  it("shows a skeleton and no form until the client is here", async () => {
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
    await renderApp("/clients/client-1/edit");
    await title("Edit client");
    expect(within(screen.getByRole("main")).getByRole("status")).toHaveTextContent("Loading");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    await act(async () => release());

    expect(await screen.findByLabelText("City")).toHaveValue("Lagos");
  });

  it("offers Retry and no form after a failure", async () => {
    server.use(http.get(ONE, () => problem(500, "INTERNAL")));
    await renderApp("/clients/client-1/edit");
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    answerClients([HARBOUR]);
    await userEvent.click(retry);

    expect(await screen.findByLabelText("City")).toHaveValue("Lagos");
  });

  it.each([
    ["an unknown id", 404, "NOT_FOUND"],
    ["a malformed id", 422, "VALIDATION_FAILED"],
  ])("says that there is no such client for %s", async (_name, status, code) => {
    server.use(http.get(ONE, () => problem(status, code)));
    await renderApp("/clients/client-1/edit");

    await title("Client not found");
    expect(screen.getByRole("link", { name: "Go to clients" })).toBeInTheDocument();
  });
});

describe("leaving", () => {
  it("opens from the client, and Cancel goes back without asking", async () => {
    answerClients([HARBOUR]);
    await renderApp("/clients/client-1");
    await userEvent.click(await screen.findByRole("link", { name: "Edit" }));
    await title("Edit client");
    await userEvent.click(await screen.findByRole("link", { name: "Cancel" }));

    await title();
    expect(prompt()).not.toBeInTheDocument();
  });

  it("asks first when something changed", async () => {
    answerClients([HARBOUR]);
    const { href } = await open();
    await retype("City", "Accra");
    await userEvent.click(screen.getByRole("link", { name: "Cancel" }));
    await screen.findByRole("dialog", { name: "Leave without saving?" });
    await userEvent.click(screen.getByRole("button", { name: "Keep editing" }));

    expect(href()).toBe("/clients/client-1/edit");
    expect(field("City")).toHaveValue("Accra");
  });
});
