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
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { queryClient, session } from "@/shared/api/session";
import { problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { Toaster } from "@/shared/ui/toast";
import { answerUpload, image } from "@/shared/upload/__tests__/support";
import { BusinessForm } from "..";
import {
  BUSINESS,
  COUNTRIES,
  NO_BUSINESS,
  PROFESSIONS,
  answerBusiness,
  answerReference,
} from "../../../../test/business";
import { server } from "../../../../test/server";

const Layout = () => (
  <QueryClientProvider client={queryClient}>
    <Link to="/">Home</Link>
    <Outlet />
    <Toaster />
  </QueryClientProvider>
);

const show = (setup?: { readonly redirectTo?: string }) => {
  session.start(tokensFor("user-1", "token"));
  const root = createRootRoute({ component: Layout, notFoundComponent: () => null });
  const page = (path: string, component: () => ReactNode) =>
    createRoute({ getParentRoute: () => root, path, component });
  const router = createRouter({
    routeTree: root.addChildren([
      page("/", () => <h1>Home page</h1>),
      page("/business", () => (
        <BusinessForm isSetup={setup !== undefined} redirectTo={setup?.redirectTo} />
      )),
    ]),
    history: createMemoryHistory({ initialEntries: ["/business"] }),
  });
  render(<RouterProvider router={router as never} />);
  return { href: () => router.state.location.href };
};
const open = async (setup?: { readonly redirectTo?: string }) => {
  const page = show(setup);
  await screen.findByLabelText("Business name");
  return page;
};

const field = (label: string) => screen.getByLabelText(label);
const list = (name: string) => screen.getByRole("combobox", { name });
const save = () => screen.getByRole("button", { name: "Save changes" });
const saveAndContinue = () => screen.getByRole("button", { name: "Save and continue" });
const retype = async (input: HTMLElement, text: string) => {
  await userEvent.clear(input);
  await userEvent.type(input, text);
};
const choose = async (name: string, option: string) => {
  await waitFor(() => expect(list(name)).toBeEnabled());
  await retype(list(name), option);
  await userEvent.click(await screen.findByRole("option", { name: option }));
};
const expectSaved = async () =>
  expect((await screen.findAllByText("Changes saved")).length).toBeGreaterThan(0);

const TEXTS = {
  "Business name": ["businessName", "Okafor Studio"],
  "Legal name": ["legalName", "Okafor Studio Ltd"],
  Website: ["website", "https://okafor.studio"],
  Phone: ["phone", "+234 803 555 0142"],
  "Address line 1": ["addressLine1", "14 Adeola Odeku Street"],
  "Address line 2": ["addressLine2", "Floor 2"],
  City: ["city", "Lagos"],
  Region: ["region", "Lagos State"],
  "Postal code": ["postalCode", "101241"],
  "Tax ID": ["taxId", "20481937-0001"],
} as const;
const STORED = Object.fromEntries(Object.values(TEXTS));

beforeEach(() => {
  queryClient.clear();
  answerReference();
});

describe("saving", () => {
  it("sends every field", async () => {
    const bodies = answerBusiness();
    await open();
    expect(save()).toHaveAttribute("aria-disabled", "true");
    for (const [label, [, text]] of Object.entries(TEXTS)) await userEvent.type(field(label), text);
    await choose("Profession", "Other");
    await userEvent.type(field("Your profession"), "Type designer");
    await choose("Country", "Nigeria");
    await userEvent.click(save());
    await expectSaved();

    expect(bodies).toEqual([
      { ...STORED, profession: "other", professionOther: "Type designer", country: "NG" },
    ]);
    expect(save()).toHaveAttribute("aria-disabled", "true");
  }, 20_000);

  it("sends every cleared field as null", async () => {
    const bodies = answerBusiness({ ...STORED, profession: "tutor", country: "NG" });
    await open();
    await waitFor(() => expect(list("Country")).toHaveValue("Nigeria"));
    expect(list("Profession")).toHaveValue("Tutor");
    for (const label of Object.keys(TEXTS)) await userEvent.clear(field(label));
    await userEvent.clear(list("Profession"));
    await userEvent.clear(list("Country"));
    await userEvent.click(save());
    await expectSaved();

    const names = [...Object.keys(STORED), "profession", "country"];
    expect(bodies).toEqual([Object.fromEntries(names.map((name) => [name, null]))]);
  });

  it("adds a scheme to the website and shows it", async () => {
    const bodies = answerBusiness();
    await open();
    await userEvent.type(field("Website"), "okafor.studio{Enter}");
    await expectSaved();

    expect(bodies).toEqual([{ website: "https://okafor.studio" }]);
    expect(field("Website")).toHaveValue("https://okafor.studio");
    expect(save()).toHaveAttribute("aria-disabled", "true");
  });

  it("keeps what is typed while a save runs, as a new change", async () => {
    let finish = () => {};
    const bodies = answerBusiness(
      {},
      () =>
        new Promise((resolve) => {
          finish = () => resolve(HttpResponse.json({ ...NO_BUSINESS, city: "Lagos" }));
        }),
    );
    await open();
    await userEvent.type(field("City"), "Lagos");
    await userEvent.click(save());
    await waitFor(() => expect(bodies).toHaveLength(1));
    await userEvent.type(field("Region"), "Lagos State");
    finish();
    await expectSaved();

    expect(field("Region")).toHaveValue("Lagos State");
    await waitFor(() => expect(save()).not.toHaveAttribute("aria-disabled", "true"));
    await userEvent.click(save());
    await waitFor(() => expect(bodies[1]).toEqual({ region: "Lagos State" }));
  });
});

describe("your profession", () => {
  it("shows only for Other, and isn't sent otherwise", async () => {
    const bodies = answerBusiness({ profession: "other", professionOther: "Type designer" });
    await open();
    await retype(field("Your profession"), "Lettering artist");
    await choose("Profession", "Tutor");
    expect(screen.queryByLabelText("Your profession")).not.toBeInTheDocument();
    await userEvent.click(save());
    await expectSaved();
    expect(bodies).toEqual([{ profession: "tutor" }]);

    await choose("Profession", "Other");
    expect(field("Your profession")).toHaveValue("");
  });

  it("leaves nothing to save after going to Other and back", async () => {
    answerBusiness({ profession: "tutor" });
    await open();
    await choose("Profession", "Other");
    await userEvent.type(field("Your profession"), "Type designer");
    await choose("Profession", "Tutor");

    expect(save()).toHaveAttribute("aria-disabled", "true");
  });

  it("shows the API's error beside it", async () => {
    answerBusiness({ profession: "other" }, () =>
      HttpResponse.json(
        {
          errorCode: "VALIDATION_FAILED",
          detail: "",
          errors: [{ path: "professionOther", message: "Refused" }],
        },
        { status: 422 },
      ),
    );
    await open();
    await userEvent.type(field("Your profession"), "Type designer{Enter}");

    await waitFor(() => expect(field("Your profession")).toHaveAccessibleDescription("Refused"));
  });
});

describe("errors", () => {
  it("lists them in a summary with the focus, which leads to the field", async () => {
    const bodies = answerBusiness();
    await open();
    await userEvent.type(field("Postal code"), "1".repeat(21));
    await userEvent.type(field("Website"), "ftp://okafor.studio{Enter}");

    const summary = await screen.findByRole("region", { name: "Check these details" });
    await waitFor(() => expect(summary).toHaveFocus());
    expect(
      within(summary)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual([
      "Website: Enter a website, like https://example.com.",
      "Postal code: Use at most 20 characters.",
    ]);
    await userEvent.click(within(summary).getByRole("button", { name: /^Website/ }));
    expect(field("Website")).toHaveFocus();
    expect(bodies).toHaveLength(0);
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
    const bodies = answerBusiness({}, fail);
    await open();
    await userEvent.type(field("City"), "Lagos");
    await userEvent.click(save());
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(field("City")).toHaveValue("Lagos");
    await userEvent.click(save());
    await expectSaved();

    expect(bodies).toEqual([{ city: "Lagos" }, { city: "Lagos" }]);
  });
});

describe("loading", () => {
  it("shows no form until the details are here", async () => {
    answerBusiness();
    show();

    expect(await screen.findByText("Loading")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(await screen.findByLabelText("Business name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Add a logo" })).toBeInTheDocument();
  });

  it("offers Retry and no form after a failure", async () => {
    server.use(http.get(BUSINESS, () => problem(500, "INTERNAL"), { once: true }));
    show();
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    answerBusiness({ city: "Lagos" });
    await userEvent.click(retry);

    expect(await screen.findByLabelText("City")).toHaveValue("Lagos");
  });

  it("without the lists: saves the rest, keeps the codes, and can load them again", async () => {
    server.use(
      http.get(COUNTRIES, () => problem(500, "INTERNAL")),
      http.get(PROFESSIONS, () => problem(500, "INTERNAL")),
    );
    const bodies = answerBusiness({ country: "NG", profession: "tutor" });
    await open();
    await waitFor(() =>
      expect(list("Country")).toHaveAccessibleDescription("Couldn’t load the list."),
    );
    expect(list("Profession")).toHaveAccessibleDescription("Couldn’t load the list.");
    await userEvent.type(field("City"), "Lagos");
    await userEvent.click(save());
    await expectSaved();
    expect(bodies).toEqual([{ city: "Lagos" }]);

    answerReference();
    await userEvent.click(
      screen.getByRole("button", { name: "Try again to load the list for Country" }),
    );
    await waitFor(() => expect(list("Country")).toHaveValue("Nigeria"));
    await waitFor(() => expect(list("Country")).toHaveFocus());
  });
});

describe("the logo", () => {
  const chooseLogo = () => userEvent.upload(screen.getByLabelText("Choose a logo"), image());

  it("is saved by itself, and leaves the form as it was", async () => {
    answerUpload();
    const bodies = answerBusiness();
    await open();
    await userEvent.type(field("City"), "Lagos");
    await chooseLogo();
    await userEvent.click(await screen.findByRole("button", { name: "Remove logo" }));
    expect(await screen.findByRole("button", { name: "Add a logo" })).toBeInTheDocument();

    expect(bodies).toEqual([{ logoFileId: "file-1" }, { logoFileId: null }]);
    expect(field("City")).toHaveValue("Lagos");
    expect(save()).not.toHaveAttribute("aria-disabled", "true");
  });

  it.each([
    ["FILE_NOT_READY", 409, "This image can’t be used. Choose it again."],
    ["FILE_ALREADY_ATTACHED", 409, "This image can’t be used. Choose it again."],
    ["FILE_PURPOSE_MISMATCH", 422, "This image can’t be used. Choose it again."],
    ["NOT_FOUND", 404, "This image is no longer available. Choose it again."],
  ])("says what is wrong when it can't be saved: %s", async (code, status, message) => {
    answerUpload();
    answerBusiness({}, () => problem(status, code));
    await open();
    await chooseLogo();

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });
});

describe("in setup", () => {
  it.each([
    ["/clients?tab=a", "/clients?tab=a"],
    [undefined, "/"],
    ["//evil.example", "/"],
  ])("saves, then goes on from %s to %s", async (redirectTo, end) => {
    const bodies = answerBusiness();
    const { href } = await open(redirectTo === undefined ? {} : { redirectTo });
    await userEvent.type(field("Business name"), "Okafor Studio");
    await userEvent.click(saveAndContinue());

    await waitFor(() => expect(href()).toBe(end));
    expect(bodies).toEqual([{ businessName: "Okafor Studio" }]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(["Save and continue", "Skip for now"])(
    "goes on without a request when nothing changed: %s",
    async (name) => {
      const bodies = answerBusiness();
      const { href } = await open({ redirectTo: "/clients" });
      await userEvent.click(screen.getByRole("button", { name }));

      await waitFor(() => expect(href()).toBe("/clients"));
      expect(bodies).toHaveLength(0);
    },
  );

  it("stays when the save fails", async () => {
    answerBusiness({}, () => problem(503, "SERVICE_UNAVAILABLE"));
    const { href } = await open({ redirectTo: "/clients" });
    await userEvent.type(field("City"), "Lagos");
    await userEvent.click(saveAndContinue());

    expect(await screen.findByRole("alert")).toHaveTextContent("Can’t reach Lanx.");
    expect(href()).toBe("/business");
  });
});

it("asks before leaving with unsaved changes", async () => {
  answerBusiness();
  await open();
  await userEvent.type(field("City"), "Lagos");
  await userEvent.click(screen.getByRole("link", { name: "Home" }));

  expect(await screen.findByRole("dialog", { name: "Leave without saving?" })).toBeInTheDocument();
});
