import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderApp } from "../../../../test/app";
import { CURRENCIES, answerBusiness, answerReference } from "../../../../test/business";
import { CLIENTS, aClient, answerClients } from "../../../../test/clients";
import { CLIENT_ID, PROPOSALS, aProposal, answerProposals } from "../../../../test/proposals";
import { server } from "../../../../test/server";

const OTHER_CLIENT = "3f0c8f0e-6d5a-4c0b-9a55-0d8f6c1b2a02";

const titled = (place: number, title: string, given: Parameters<typeof aProposal>[0] = {}) =>
  aProposal({
    id: `proposal-${place}`,
    number: `PRO-000${place}`,
    title,
    createdAt: `2026-12-0${place}T09:00:00.000Z`,
    ...given,
  });

const APP = titled(1, "App", { status: "sent", validUntilOn: "2027-01-15", total: 645_000 });
const BRAND = titled(2, "Brand", { currency: "JPY", total: 645_000, clientId: OTHER_CLIENT });
const CHECKOUT = titled(3, "Checkout", { currency: "KWD", total: 645_000 });
const ALL = [APP, BRAND, CHECKOUT];

beforeEach(() => {
  answerBusiness();
  answerReference();
  answerClients([aClient({ id: CLIENT_ID })]);
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));
});

const open = async (address = "/proposals") => {
  const app = await renderApp(address);
  await screen.findByRole("heading", { name: "Proposals" });
  return app;
};
const titles = () =>
  screen
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("[data-row-title]")?.textContent);
const shows = (...expected: string[]) => waitFor(() => expect(titles()).toEqual(expected));
const button = (name: string) => screen.findByRole("button", { name });
const sortButton = (choice: string) =>
  screen.findByRole("button", { name: new RegExp(`^Sort: ?${choice}$`) });
const filter = (name: string) => userEvent.click(screen.getByRole("link", { name }));
const searchBox = () => screen.getByRole("searchbox", { name: "Search proposals" });
const searchFor = (text: string) => userEvent.type(searchBox(), `${text}{Enter}`);
const sortBy = async (from: string, to: string) => {
  await userEvent.click(await sortButton(from));
  await userEvent.click(await screen.findByRole("menuitemradio", { name: to }));
};
const results = () => screen.getByRole("region", { name: "Results" });
const announced = (text: string) =>
  waitFor(() =>
    expect(screen.getAllByRole("status").map((status) => status.textContent)).toContain(text),
  );

/** Holds the answers to matching requests until it is let go. */
const hold = (url: string, matches: (query: URLSearchParams) => boolean = () => true) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(url, async ({ request }) => {
      if (matches(new URL(request.url).searchParams)) await held;
      return undefined;
    }),
  );
  return () => act(async () => release());
};

describe("rows", () => {
  it("show the number, title, client, status, date and total", async () => {
    answerProposals(ALL);
    await open();
    await shows("Checkout", "Brand", "App");
    const app = within(screen.getAllByRole("row")[3] as HTMLElement);

    expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "Number",
      "Proposal",
      "Status",
      "Valid until",
      "Total",
    ]);
    expect(app.getByRole("cell", { name: "PRO-0001" })).toBeInTheDocument();
    expect(app.getByText("Harbour Coffee Co.")).toBeInTheDocument();
    expect(app.getByRole("cell", { name: "Sent" })).toBeInTheDocument();
    expect(app.getByRole("cell", { name: "15 Jan 2027" })).toBeInTheDocument();
    expect(screen.getAllByRole("cell", { name: "Not set" })).toHaveLength(2);
    await announced("3 proposals shown");
  });

  it("give each total its currency's symbol and decimals", async () => {
    answerProposals([...ALL, titled(4, "Unknown", { currency: "XTS", total: 645_000 })]);
    await open();
    await shows("Unknown", "Checkout", "Brand", "App");
    const totals = screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell").at(-1)?.textContent);

    expect(totals).toEqual(["XTS", "KWD\u00A0645.000", "¥645,000", "$6,450.00"]);
  });
});

describe("the address", () => {
  it("follows the filter, search and sort, and each keeps the rest", async () => {
    const sent = answerProposals(ALL);
    const { href } = await open(`/proposals?clientId=${CLIENT_ID}`);
    await shows("Checkout", "App");
    await sortBy("Newest", "Oldest");
    await shows("App", "Checkout");
    await filter("Draft");
    await shows("Checkout");
    await searchFor("0003");
    await waitFor(() =>
      expect(Object.fromEntries(new URL(href(), "http://a.test").searchParams)).toEqual({
        status: "draft",
        q: "0003",
        sort: "createdAt",
        clientId: CLIENT_ID,
      }),
    );
    await shows("Checkout");

    expect(sent.at(-1)?.query).toEqual({
      status: "draft",
      q: "0003",
      sort: "createdAt",
      clientId: CLIENT_ID,
    });
    await filter("All");
    await sortBy("Oldest", "Newest");
    await userEvent.clear(searchBox());
    await waitFor(() => expect(href()).toBe(`/proposals?clientId=${CLIENT_ID}`));
  });

  it("opens with what it says, as after a reload", async () => {
    const sent = answerProposals(ALL);
    await open("/proposals?status=sent&q=app&sort=createdAt");
    await shows("App");

    expect(searchBox()).toHaveValue("app");
    expect(screen.getByRole("link", { name: "Sent" })).toHaveAttribute("aria-current", "page");
    expect(await sortButton("Oldest")).toBeInTheDocument();
    expect(sent.map(({ query }) => query)).toEqual([
      { status: "sent", q: "app", sort: "createdAt" },
    ]);
  });

  it("with bad values, uses the defaults", async () => {
    const sent = answerProposals(ALL);
    await open("/proposals?status=x&sort=age&clientId=abc");
    await shows("Checkout", "Brand", "App");

    expect(sent.map(({ query }) => query)).toEqual([{ sort: "-createdAt" }]);
    expect(screen.queryByText(/^Only proposals for/)).not.toBeInTheDocument();
  });

  it("goes Back over a filter, but not over a search", async () => {
    answerProposals(ALL);
    const { router, href } = await open();
    await shows("Checkout", "Brand", "App");
    await filter("Draft");
    await shows("Checkout", "Brand");
    await searchFor("bra");
    await shows("Brand");
    act(() => void router.history.back());
    await shows("Checkout", "Brand", "App");

    expect(href()).toBe("/proposals");
    expect(searchBox()).toHaveValue("");
  });

  it("gives the same list on Back from another page", async () => {
    answerProposals(ALL);
    const address = `/proposals?status=draft&q=check&sort=createdAt&clientId=${CLIENT_ID}`;
    const { router, href } = await open(address);
    await shows("Checkout");
    const before = href();
    await userEvent.click(screen.getByRole("link", { name: "Clients" }));
    await screen.findByRole("heading", { level: 1, name: "Clients" });
    act(() => void router.history.back());
    await shows("Checkout");

    expect(href()).toBe(before);
    expect(searchBox()).toHaveValue("check");
  });
});

describe("no rows", () => {
  const STATUS = "Proposals with this status show here.";
  const LOOKS_AT = "Search looks at titles and numbers.";

  it.each([
    [
      "/proposals",
      "No proposals yet",
      "Write what you’ll do and what it costs. Your client can accept it online.",
    ],
    ["/proposals?status=draft", "No draft proposals", STATUS],
    ["/proposals?status=sent", "No sent proposals", STATUS],
    ["/proposals?status=accepted", "No accepted proposals", STATUS],
    ["/proposals?status=declined", "No declined proposals", STATUS],
    ["/proposals?status=expired", "No expired proposals", STATUS],
    ["/proposals?q=zed", "No proposals match “zed”", LOOKS_AT],
    ["/proposals?q=zed&status=sent", "No proposals match “zed”", LOOKS_AT],
    [`/proposals?q=zed&clientId=${CLIENT_ID}`, "No proposals match “zed”", LOOKS_AT],
    [`/proposals?clientId=${CLIENT_ID}`, "No proposals for this client", null],
    [`/proposals?clientId=${CLIENT_ID}&status=sent`, "No proposals for this client", null],
  ])("at %s", async (address, title, text) => {
    answerProposals();
    await open(address);
    const heading = await screen.findByRole("heading", { name: title });

    expect(heading.parentElement?.textContent).toBe(`${title}${text ?? ""}`);
    expect(screen.queryAllByRole("button", { name: "Clear search" })).toHaveLength(
      address.includes("q=") ? 1 : 0,
    );
    await announced("No proposals match");
  });

  it("Clear search keeps the rest, and focuses the search box", async () => {
    answerProposals(ALL);
    const { href } = await open("/proposals?status=draft&q=zed&sort=createdAt");
    await userEvent.click(await button("Clear search"));
    await shows("Brand", "Checkout");

    expect(href()).toBe("/proposals?status=draft&sort=createdAt");
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
  });
});

describe("one client", () => {
  const ADDRESS = `/proposals?status=draft&sort=createdAt&clientId=${CLIENT_ID}`;

  it("is named, and Show all keeps the rest and focuses the results", async () => {
    answerProposals(ALL);
    const { href } = await open(ADDRESS);
    await shows("Checkout");
    expect(await screen.findByText("Only proposals for Harbour Coffee Co.")).toBeInTheDocument();
    await filter("Show all");
    await shows("Brand", "Checkout");

    expect(href()).toBe("/proposals?status=draft&sort=createdAt");
    expect(screen.queryByText(/^Only proposals for/)).not.toBeInTheDocument();
    expect(results()).toHaveFocus();
  });

  it("has no name while it loads", async () => {
    answerProposals(ALL);
    const release = hold(`${CLIENTS}/:id`);
    await open(ADDRESS);
    await shows("Checkout");
    expect(screen.getByText("Only proposals for one client")).toBeInTheDocument();
    await release();

    expect(await screen.findByText("Only proposals for Harbour Coffee Co.")).toBeInTheDocument();
  });

  it("has no name when it can't be read, and the rows still show", async () => {
    answerProposals(ALL);
    answerClients();
    await open(ADDRESS);
    await shows("Checkout");

    expect(screen.getByText("Only proposals for one client")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("loading", () => {
  it.each([
    ["proposals", PROPOSALS],
    ["currencies", CURRENCIES],
  ])("waits for the %s, and announces no count", async (_name, url) => {
    answerProposals(ALL);
    const release = hold(url);
    await open();
    expect(within(results()).getByRole("status")).toHaveTextContent("Loading");
    expect(searchBox()).toBeInTheDocument();
    expect(screen.queryByText(/proposals? shown/)).not.toBeInTheDocument();
    await release();

    await shows("Checkout", "Brand", "App");
  });

  it("keeps the old rows, marked busy, while others load", async () => {
    answerProposals(ALL);
    const release = hold(PROPOSALS, (query) => query.get("status") === "sent");
    await open();
    await shows("Checkout", "Brand", "App");
    await filter("Sent");
    await waitFor(() => expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true"));
    expect(titles()).toEqual(["Checkout", "Brand", "App"]);
    await release();
    await shows("App");

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    await announced("1 proposal shown");
  });
});

const slow = (status: number, code: string) =>
  HttpResponse.json(
    { errorCode: code, detail: code },
    { status, headers: { "Retry-After": "120" } },
  );

describe("a failed read", () => {
  it.each([
    ["a 429", () => slow(429, "TOO_MANY_REQUESTS"), "Too many attempts. Try again in 2 minutes."],
    ["a 503", () => slow(503, "SERVICE_UNAVAILABLE"), "Can’t reach Lanx. Try again in a moment."],
    ["a 500", () => problem(500, "INTERNAL"), "Something went wrong."],
  ])("explains %s, and Retry loads the rows", async (_name, answer, words) => {
    server.use(http.get(PROPOSALS, answer));
    await open();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    answerProposals(ALL);
    await userEvent.click(await button("Retry"));
    await shows("Checkout", "Brand", "App");

    expect(results()).toHaveFocus();
  });

  it("of the currencies shows no rows, and Retry reads both again", async () => {
    const sent = answerProposals(ALL);
    server.use(
      http.get(CURRENCIES, () =>
        HttpResponse.json({ errorCode: "INTERNAL", requestId: "req-1" }, { status: 500 }),
      ),
    );
    await open();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong.Request ID: req-1",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText(/proposals? shown/)).not.toBeInTheDocument();
    answerReference();
    await userEvent.click(await button("Retry"));
    await shows("Checkout", "Brand", "App");

    expect(sent).toHaveLength(2);
  });

  it("explains a lost connection after trying again by itself", async () => {
    server.use(http.get(PROPOSALS, () => HttpResponse.error()));
    await open();

    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Can’t reach Lanx. Try again in a moment.",
    );
  }, 15_000);
});

describe("Load more", () => {
  const failPages = (answer: () => ReturnType<typeof problem>) =>
    server.use(
      http.get(PROPOSALS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor") ? answer() : undefined,
      ),
    );

  it("adds rows, focuses the first new one, and goes away after the last page", async () => {
    answerProposals(ALL, { pageSize: 2 });
    await open();
    await shows("Checkout", "Brand");
    await userEvent.click(await button("Load more"));
    await shows("Checkout", "Brand", "App");

    expect(screen.getByText("App")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    await announced("3 proposals shown");
  });

  it("keeps the rows after a failure, and Retry asks for that page again", async () => {
    answerProposals(ALL, { pageSize: 2 });
    failPages(() => problem(500, "INTERNAL"));
    await open();
    await userEvent.click(await button("Load more"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
    expect(titles()).toEqual(["Checkout", "Brand"]);
    expect(await button("Retry")).toHaveFocus();
    const sent = answerProposals(ALL, { pageSize: 2 });
    await userEvent.click(await button("Retry"));
    await shows("Checkout", "Brand", "App");

    expect(sent.map(({ query }) => query.cursor)).toEqual(["2"]);
  });

  it("starts the list again when the cursor is refused", async () => {
    const sent = answerProposals(ALL, { pageSize: 2 });
    failPages(() => problem(400, "INVALID_CURSOR"));
    await open();
    await userEvent.click(await button("Load more"));
    await waitFor(() => expect(sent).toHaveLength(2));
    await shows("Checkout", "Brand");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
