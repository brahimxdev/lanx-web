import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderApp } from "../../../../test/app";
import { COUNTRIES, answerBusiness, answerReference } from "../../../../test/business";
import { CLIENTS, answerClients } from "../../../../test/clients";
import { server } from "../../../../test/server";

const NO_NAME = "Enter a company name or a first name.";
const EMAIL_USED = "You already have an active client with this email.";

beforeEach(() => {
  answerBusiness();
  answerReference();
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));
});

const title = (name: string) => screen.findByRole("heading", { level: 1, name });
const open = async () => {
  const app = await renderApp("/clients/new");
  await title("New client");
  return app;
};
const field = (label: string) => screen.getByLabelText(label);
const country = () => screen.getByRole("combobox", { name: "Country" });
const prompt = () => screen.queryByRole("dialog", { name: "Leave without saving?" });
const type = (label: string, text: string) => userEvent.type(field(label), text);
const fill = async () => {
  await type("Company name", "Harbour");
  await type("Email", "a@harbour.example");
};
const add = () => screen.getByRole("button", { name: "Add client" });
const press = () => userEvent.click(add());
const summary = () => screen.findByRole("region", { name: "Check these details" });
const posts = (sent: ReturnType<typeof answerClients>) =>
  sent.filter(({ method }) => method === "POST");

/** Keeps the key of every try, and answers only the first. */
const failOnce = (answer: () => Response) => {
  const keys: (string | null)[] = [];
  server.use(
    http.post(CLIENTS, ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key"));
      return keys.length === 1 ? (answer() as HttpResponse<null>) : undefined;
    }),
  );
  return keys;
};

describe("adding", () => {
  it.each([
    ["Company name", "companyName", "Harbour"],
    ["First name", "firstName", "Ada"],
  ])("needs only an email and a %s, then shows the client", async (label, name, text) => {
    const sent = answerClients();
    const { href } = await open();
    await type(label, ` ${text} `);
    await type("Email", "a@harbour.example");
    await press();

    expect(await title(text)).toHaveFocus();
    expect(href()).toBe("/clients/client-1");
    expect(screen.getByText("Client added")).toBeInTheDocument();
    expect(prompt()).not.toBeInTheDocument();
    expect(posts(sent).map(({ body }) => body)).toEqual([
      { [name]: text, email: "a@harbour.example" },
    ]);
  });

  it("sends every field", async () => {
    const sent = answerClients();
    await open();
    const texts = {
      "Company name": ["companyName", "Harbour"],
      "First name": ["firstName", "Daniel"],
      "Last name": ["lastName", "Reyes"],
      Email: ["email", "a@harbour.example"],
      "Phone (optional)": ["phone", "+1 415 555 0134"],
      "Address line 1": ["addressLine1", "18 Pier Street"],
      "Address line 2": ["addressLine2", "Floor 2"],
      City: ["city", "Lagos"],
      Region: ["region", "Lagos State"],
      "Postal code": ["postalCode", "101241"],
      "Tax ID": ["taxId", "TAX-1"],
      "Private notes": ["notes", "Call on Thursday."],
    } as const;
    for (const [label, [, text]] of Object.entries(texts)) await type(label, text);
    await userEvent.type(country(), "Nigeria");
    await userEvent.click(await screen.findByRole("option", { name: "Nigeria" }));
    await press();
    await title("Harbour");

    expect(posts(sent)[0]?.body).toEqual({
      ...Object.fromEntries(Object.values(texts)),
      country: "NG",
    });
  }, 20_000);

  it("never offers the user's own details", async () => {
    answerClients();
    await open();

    const inputs = [...screen.getAllByRole("textbox"), screen.getByRole("combobox")];
    expect(inputs).toHaveLength(13);
    for (const input of inputs) expect(input).toHaveAttribute("autocomplete", "off");
  });

  it("saves the rest when countries fail to load", async () => {
    server.use(http.get(COUNTRIES, () => problem(500, "INTERNAL")));
    const sent = answerClients();
    await open();
    await waitFor(() => expect(country()).toHaveAccessibleDescription("Couldn’t load the list."));
    await fill();
    await press();
    await title("Harbour");

    expect(posts(sent)).toHaveLength(1);
  });
});

describe("one client for one intent", () => {
  it("sends one request for two presses", async () => {
    const sent = answerClients();
    await open();
    await fill();
    await userEvent.dblClick(add());
    await title("Harbour");

    expect(posts(sent)).toHaveLength(1);
  });

  it("keeps the key after a lost answer", async () => {
    answerClients();
    const keys = failOnce(() => HttpResponse.error());
    await open();
    await fill();
    await press();
    await screen.findByRole("alert");
    await press();
    await title("Harbour");

    expect(keys[0]).toBeTruthy();
    expect(keys).toEqual([keys[0], keys[0]]);
  });

  it("uses another key when the form was changed in between", async () => {
    answerClients();
    const keys = failOnce(() => HttpResponse.error());
    await open();
    await fill();
    await press();
    await screen.findByRole("alert");
    await type("City", "Lagos");
    await press();
    await title("Harbour");

    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
  });
});

describe("the name", () => {
  it("is asked for on the company name, until a first name is typed", async () => {
    const sent = answerClients();
    await open();
    await type("Last name", "Obi");
    await type("Email", "a@harbour.example");
    await press();
    expect(await summary()).toHaveTextContent(`Company name: ${NO_NAME}`);
    expect(field("Company name")).toBeInvalid();
    await type("First name", "A");

    await waitFor(() => expect(field("Company name")).toBeValid());
    expect(screen.queryByText(NO_NAME)).not.toBeInTheDocument();
    expect(posts(sent)).toHaveLength(0);
  });

  it("isn't asked for before the form is sent", async () => {
    answerClients();
    await open();
    await type("First name", "Ada");
    await userEvent.clear(field("First name"));
    await userEvent.tab();
    await type("Last name", "Obi");

    expect(field("Company name")).toBeValid();
    expect(screen.queryByText(NO_NAME)).not.toBeInTheDocument();
  });
});

describe("errors", () => {
  it("shows a used email on the field and in the summary, and keeps what was typed", async () => {
    answerClients();
    server.use(http.post(CLIENTS, () => problem(409, "ALREADY_EXISTS")));
    const { href } = await open();
    await fill();
    await press();
    const shown = await summary();

    await waitFor(() => expect(shown).toHaveFocus());
    expect(shown).toHaveTextContent(`Email: ${EMAIL_USED}`);
    expect(field("Email")).toHaveAccessibleDescription(new RegExp(EMAIL_USED));
    expect(field("Email")).toHaveValue("a@harbour.example");
    expect(field("Company name")).toHaveValue("Harbour");
    expect(href()).toBe("/clients/new");
    await userEvent.click(within(shown).getByRole("button"));
    expect(field("Email")).toHaveFocus();
  });

  it("shows the API's messages beside their fields", async () => {
    answerClients();
    const errors = [{ path: "taxId", message: "Refused" }];
    server.use(
      http.post(CLIENTS, () =>
        HttpResponse.json({ errorCode: "VALIDATION_FAILED", errors }, { status: 422 }),
      ),
    );
    await open();
    await fill();
    await press();

    expect(await summary()).toHaveTextContent("Tax ID: Refused");
    expect(field("Tax ID")).toHaveAccessibleDescription("Refused");
  });

  it.each([
    [409, "IDEMPOTENCY_KEY_IN_USE", "Still saving. Try again in a moment."],
    [429, "TOO_MANY_REQUESTS", "Too many attempts. Try again in 2 minutes."],
    [503, "SERVICE_UNAVAILABLE", "Can’t reach Lanx. Try again in a moment."],
    [500, "INTERNAL", "Something went wrong.Request ID: req-1"],
  ])("explains a %i %s, and can be sent again", async (status, errorCode, words) => {
    answerClients();
    failOnce(() =>
      HttpResponse.json(
        { errorCode, requestId: "req-1" },
        { status, headers: { "Retry-After": "120" } },
      ),
    );
    await open();
    await fill();
    await press();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(field("Company name")).toHaveValue("Harbour");
    await press();

    await title("Harbour");
  });

  it("explains a lost connection", async () => {
    answerClients();
    failOnce(() => HttpResponse.error());
    await open();
    await fill();
    await press();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can’t reach Lanx. Try again in a moment.",
    );
    expect(field("Email")).toHaveValue("a@harbour.example");
  });
});

describe("leaving", () => {
  it("opens from the list, and Cancel goes back without asking", async () => {
    answerClients();
    await renderApp("/clients");
    await userEvent.click(await screen.findByRole("link", { name: "New client" }));
    await title("New client");
    await userEvent.click(screen.getByRole("link", { name: "Cancel" }));

    await title("Clients");
    expect(prompt()).not.toBeInTheDocument();
  });

  it("asks first when something was typed", async () => {
    answerClients();
    const { href, router } = await open();
    await type("City", "Lagos");
    act(() => void router.navigate({ to: "/clients" }));
    await screen.findByRole("dialog", { name: "Leave without saving?" });
    expect(href()).toBe("/clients/new");
    await userEvent.click(screen.getByRole("button", { name: "Leave" }));

    await title("Clients");
  });
});
