import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { renderApp } from "../../../../test/app";
import { answerBusiness } from "../../../../test/business";
import { CLIENTS, aClient, answerClients } from "../../../../test/clients";
import { server } from "../../../../test/server";

const named = (id: string, companyName: string, given: Parameters<typeof aClient>[0] = {}) =>
  aClient({
    id,
    companyName,
    displayName: companyName,
    email: `${companyName.toLowerCase()}@mail.example`,
    ...given,
  });

const ADA = named("1", "Ada", { firstName: "Maya", lastName: "Fennel", phone: "+44 20 7946 0112" });
const BOLA = named("2", "Bola");
const CHI = named("3", "Chi");
const OLD = named("4", "Oldham", { status: "archived" });
const ALL = [ADA, BOLA, CHI, OLD];

beforeEach(() => {
  answerBusiness();
  answerRefresh(() => HttpResponse.json(tokensFor("user-1", "token-1")));
});

const open = async (address = "/clients") => {
  const app = await renderApp(address);
  await screen.findByRole("heading", { name: "Clients" });
  return app;
};
const names = () =>
  screen
    .queryAllByRole("row")
    .slice(1)
    .map((row) => row.querySelector("[data-client-name]")?.textContent);
const shows = (...expected: string[]) => waitFor(() => expect(names()).toEqual(expected));
const button = (name: string) => screen.findByRole("button", { name });
const sortButton = (choice: string) =>
  screen.findByRole("button", { name: new RegExp(`^Sort: ?${choice}$`) });
const filter = (name: string) => userEvent.click(screen.getByRole("link", { name }));
const searchBox = () => screen.getByRole("searchbox", { name: "Search clients" });
const searchFor = (text: string) => userEvent.type(searchBox(), `${text}{Enter}`);
const sortBy = async (from: string, to: string) => {
  await userEvent.click(await sortButton(from));
  await userEvent.click(await screen.findByRole("menuitemradio", { name: to }));
};
const announced = (text: string) =>
  waitFor(() =>
    expect(screen.getAllByRole("status").map((status) => status.textContent)).toContain(text),
  );

/** Holds the answers to matching requests until it is let go. */
const hold = (matches: (query: URLSearchParams) => boolean) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(CLIENTS, async ({ request }) => {
      if (matches(new URL(request.url).searchParams)) await held;
      return undefined;
    }),
  );
  return () => act(async () => release());
};

describe("rows", () => {
  it("show the client, email and phone", async () => {
    answerClients(ALL);
    await open();
    await shows("Ada", "Bola", "Chi");
    const [, ada, bola] = screen.getAllByRole("row") as [HTMLElement, HTMLElement, HTMLElement];

    expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "Client",
      "Email",
      "Phone",
    ]);
    expect(within(ada).getByText("Maya Fennel")).toBeInTheDocument();
    expect(within(ada).getByRole("cell", { name: "ada@mail.example" })).toBeInTheDocument();
    expect(within(ada).getByRole("cell", { name: "+44 20 7946 0112" })).toBeInTheDocument();
    expect(within(bola).getByRole("cell", { name: "Not set" })).toBeInTheDocument();
    await announced("3 clients shown");
  });

  it.each(["click", "Enter"])("open their client on %s", async (how) => {
    answerClients(ALL);
    const { href } = await open();
    const link = await screen.findByRole("link", { name: "Bola" });
    if (how === "click") await userEvent.click(link);
    else {
      link.focus();
      await userEvent.keyboard("{Enter}");
    }

    await screen.findByRole("heading", { level: 1, name: "Bola" });
    expect(screen.getByRole("main")).toHaveFocus();
    expect(href()).toBe("/clients/2");
  });

  it("have a status badge under Archived and All only", async () => {
    answerClients([ADA, OLD]);
    await open();
    await shows("Ada");
    const table = () => within(screen.getByRole("table"));
    expect(table().queryByText("Active")).not.toBeInTheDocument();
    await filter("All");
    await shows("Ada", "Oldham");
    expect(table().getByText("Active")).toBeInTheDocument();
    expect(table().getByText("Archived")).toBeInTheDocument();
    await filter("Archived");
    await shows("Oldham");

    expect(table().getByText("Archived")).toBeInTheDocument();
    await announced("1 client shown");
  });
});

describe("the address", () => {
  it("follows the filter, search and sort, and each keeps the other two", async () => {
    answerClients(ALL);
    const { href } = await open();
    await shows("Ada", "Bola", "Chi");
    await filter("All");
    await shows("Ada", "Bola", "Chi", "Oldham");
    await sortBy("Name A–Z", "Name Z–A");
    await shows("Oldham", "Chi", "Bola", "Ada");
    await searchFor("ola");
    await shows("Bola");
    expect(href()).toBe("/clients?status=all&q=ola&sort=-name");
    await filter("Archived");
    await waitFor(() => expect(href()).toBe("/clients?status=archived&q=ola&sort=-name"));
    await filter("Active");
    await sortBy("Name Z–A", "Name A–Z");
    await userEvent.clear(searchBox());

    await waitFor(() => expect(href()).toBe("/clients"));
  });

  it("opens with what it says, as after a reload", async () => {
    const sent = answerClients(ALL);
    await open("/clients?status=all&q=ada&sort=-name");
    await shows("Ada");

    expect(searchBox()).toHaveValue("ada");
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");
    expect(await sortButton("Name Z–A")).toBeInTheDocument();
    expect(sent.map(({ query }) => query)).toEqual([{ status: "all", q: "ada", sort: "-name" }]);
  });

  it("with bad values, uses the defaults", async () => {
    const sent = answerClients(ALL);
    await open("/clients?status=x&sort=age&other=1");
    await shows("Ada", "Bola", "Chi");

    expect(sent.map(({ query }) => query)).toEqual([{ status: "active", sort: "name" }]);
    expect(await sortButton("Name A–Z")).toBeInTheDocument();
  });

  it("goes Back over a filter, but not over a search", async () => {
    answerClients(ALL);
    const { router, href } = await open();
    await shows("Ada", "Bola", "Chi");
    await filter("All");
    await shows("Ada", "Bola", "Chi", "Oldham");
    await searchFor("ola");
    await shows("Bola");
    act(() => void router.history.back());
    await shows("Ada", "Bola", "Chi");

    expect(href()).toBe("/clients");
    expect(searchBox()).toHaveValue("");
  });

  it("keeps the filter, search and sort on Back from a client", async () => {
    answerClients(ALL);
    const { router, href } = await open("/clients?status=all&q=ola&sort=-name");
    await shows("Bola");
    await userEvent.click(screen.getByRole("link", { name: "Bola" }));
    await screen.findByRole("heading", { name: "Bola", level: 1 });
    act(() => void router.history.back());
    await shows("Bola");

    expect(href()).toBe("/clients?status=all&q=ola&sort=-name");
    expect(searchBox()).toHaveValue("ola");
    expect(await sortButton("Name Z–A")).toBeInTheDocument();
  });
});

describe("no rows", () => {
  const ADD = "Add the people and companies you work for.";
  const LOOKS_AT = "Search looks at names and email addresses.";

  it.each([
    ["/clients", "No active clients", ADD],
    ["/clients?status=archived", "No archived clients", "Clients you archive are kept here."],
    ["/clients?status=all", "No clients yet", ADD],
    ["/clients?q=zed", "No clients match “zed”", `${LOOKS_AT} Archived clients are under All.`],
    ["/clients?q=zed&status=archived", "No clients match “zed”", LOOKS_AT],
    ["/clients?q=zed&status=all", "No clients match “zed”", LOOKS_AT],
  ])("at %s", async (address, title, text) => {
    answerClients();
    await open(address);

    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { name: "Clear search" })).toHaveLength(
      address.includes("q=") ? 1 : 0,
    );
    await announced("No clients match");
  });

  it("Clear search keeps the filter and sort, and focuses the search box", async () => {
    answerClients(ALL);
    const { href } = await open("/clients?status=all&q=zed&sort=-name");
    await userEvent.click(await button("Clear search"));
    await shows("Oldham", "Chi", "Bola", "Ada");

    expect(href()).toBe("/clients?status=all&sort=-name");
    expect(searchBox()).toHaveValue("");
    expect(searchBox()).toHaveFocus();
  });
});

describe("loading", () => {
  it("shows the toolbar at once and announces no count", async () => {
    answerClients(ALL);
    const release = hold(() => true);
    await open();
    const results = within(screen.getByRole("region", { name: "Results" }));
    expect(results.getByRole("status")).toHaveTextContent("Loading");
    expect(searchBox()).toBeInTheDocument();
    expect(screen.queryByText(/clients? shown/)).not.toBeInTheDocument();
    await release();

    await shows("Ada", "Bola", "Chi");
  });

  it("keeps the old rows, marked busy, while others load", async () => {
    answerClients(ALL);
    const release = hold((query) => query.get("status") === "all");
    await open();
    await shows("Ada", "Bola", "Chi");
    await filter("All");
    await waitFor(() => expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true"));
    expect(names()).toEqual(["Ada", "Bola", "Chi"]);
    await release();
    await shows("Ada", "Bola", "Chi", "Oldham");

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
  });

  it("doesn't say a new search has no match before the answer", async () => {
    answerClients(ALL);
    const release = hold((query) => query.get("q") === "zedd");
    const { href } = await open("/clients?q=zed");
    await screen.findByRole("heading", { name: "No clients match “zed”" });
    await searchFor("d");
    await waitFor(() => expect(href()).toBe("/clients?q=zedd"));
    expect(screen.getByRole("heading", { name: "No clients match “zed”" })).toBeInTheDocument();
    await release();

    expect(
      await screen.findByRole("heading", { name: "No clients match “zedd”" }),
    ).toBeInTheDocument();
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
    server.use(http.get(CLIENTS, answer));
    await open();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    answerClients(ALL);
    await userEvent.click(await button("Retry"));
    await shows("Ada", "Bola", "Chi");

    expect(screen.getByRole("region", { name: "Results" })).toHaveFocus();
  });

  it("explains a lost connection after trying again by itself", async () => {
    server.use(http.get(CLIENTS, () => HttpResponse.error()));
    await open();

    expect(await screen.findByRole("alert", {}, { timeout: 8000 })).toHaveTextContent(
      "Can’t reach Lanx. Try again in a moment.",
    );
  }, 15_000);

  it("shows the request id", async () => {
    server.use(
      http.get(CLIENTS, () =>
        HttpResponse.json({ errorCode: "INTERNAL", requestId: "req-1" }, { status: 500 }),
      ),
    );
    await open();

    expect(await screen.findByRole("alert")).toHaveTextContent("Request ID: req-1");
  });
});

describe("Load more", () => {
  it("adds rows, focuses the first new one, and goes away after the last page", async () => {
    answerClients(ALL, { pageSize: 2 });
    await open();
    await shows("Ada", "Bola");
    await userEvent.click(await button("Load more"));
    await shows("Ada", "Bola", "Chi");

    expect(screen.getByText("Chi")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
    await announced("3 clients shown");
  });

  it("leaves the focus alone when it has moved on", async () => {
    answerClients(ALL, { pageSize: 2 });
    const release = hold((query) => query.has("cursor"));
    await open();
    await userEvent.click(await button("Load more"));
    await button("Loading…");
    await userEvent.click(searchBox());
    await release();
    await shows("Ada", "Bola", "Chi");

    expect(searchBox()).toHaveFocus();
  });

  it("keeps the rows after a failure, and Retry asks for that page again", async () => {
    const sent = answerClients(ALL, { pageSize: 2 });
    server.use(
      http.get(CLIENTS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor") ? problem(500, "INTERNAL") : undefined,
      ),
    );
    await open();
    await userEvent.click(await button("Load more"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
    expect(names()).toEqual(["Ada", "Bola"]);
    expect(await button("Retry")).toHaveFocus();
    server.use(
      http.get(CLIENTS, ({ request }) => {
        sent.push({ query: Object.fromEntries(new URL(request.url).searchParams) } as never);
        return HttpResponse.json({ data: [CHI], nextCursor: null });
      }),
    );
    await userEvent.click(await button("Retry"));
    await shows("Ada", "Bola", "Chi");

    expect(sent.at(-1)?.query).toMatchObject({ cursor: "2" });
    expect(screen.getByText("Chi")).toHaveFocus();
  });

  it("starts the list again when the cursor is refused", async () => {
    const sent = answerClients(ALL, { pageSize: 2 });
    server.use(
      http.get(CLIENTS, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? problem(400, "INVALID_CURSOR")
          : undefined,
      ),
    );
    await open();
    await userEvent.click(await button("Load more"));
    await waitFor(() => expect(sent).toHaveLength(2));
    await shows("Ada", "Bola");

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
