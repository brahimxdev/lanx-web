import { test as base, expect, type Page } from "@playwright/test";

const API = "http://localhost:3000/api/v1";
const DEV_USER = {
  email: process.env.DEV_USER_EMAIL ?? "dev@lanx.test",
  password: process.env.DEV_USER_PASSWORD ?? "DevPassword123!",
};

type SessionModule = typeof import("@/shared/api/session");

const accessToken = (tab: Page) =>
  tab.evaluate(async (path) => {
    const { session } = (await import(path)) as SessionModule;
    return session.accessToken();
  }, "/src/shared/api/session/index.ts");

const requestMe = (tab: Page) =>
  tab.evaluate(async (path) => {
    const { api } = (await import(path)) as SessionModule;
    const { response } = await api.GET("/api/v1/me");
    return response.status;
  }, "/src/shared/api/session/index.ts");

const expectHome = (tab: Page) =>
  expect(tab.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();

// Shared by all runs: the API allows five sign-ins in 15 minutes. --repeat-each would start a new worker each time.
const test = base.extend<object, { tabs: readonly [Page, Page] }>({
  tabs: [
    async ({ browser }, use) => {
      const context = await browser.newContext({ baseURL: "http://localhost:5173" });
      const signIn = await context.request.post(`${API}/auth/sign-in`, { data: DEV_USER });
      expect(signIn.status()).toBe(200);

      const tabs = [await context.newPage(), await context.newPage()] as const;
      for (const tab of tabs) {
        await tab.goto("/");
        await expectHome(tab);
      }
      await use(tabs);
      await context.close();
    },
    { scope: "worker" },
  ],
});

const refreshTogether = async (tabs: readonly [Page, Page]) => {
  const context = tabs[0].context();
  const blocked = await Promise.all(tabs.map(accessToken));
  expect(blocked).not.toContain(null);

  await context.route(`${API}/me`, async (route) => {
    const token = route.request().headers()["authorization"]?.replace("Bearer ", "");
    if (!token || !blocked.includes(token)) return route.continue();
    return route.fulfill({
      status: 401,
      contentType: "application/problem+json",
      headers: { "Access-Control-Allow-Origin": "http://localhost:5173" },
      json: { errorCode: "EXPIRED_TOKEN", statusCode: 401, title: "Expired token" },
    });
  });
  const refreshes: number[] = [];
  const countRefresh = (response: { url: () => string; status: () => number }) => {
    if (response.url() === `${API}/auth/refresh`) refreshes.push(response.status());
  };
  context.on("response", countRefresh);

  try {
    expect(await Promise.all(tabs.map(requestMe))).toEqual([200, 200]);
    expect(refreshes).toEqual([200, 200]);
    for (const tab of tabs) await expectHome(tab);
  } finally {
    context.off("response", countRefresh);
    await context.unroute(`${API}/me`);
  }
};

// One pass proves little about a race.
for (let run = 1; run <= 20; run += 1) {
  test(`two tabs that refresh at once both stay signed in (${run} of 20)`, ({ tabs }) =>
    refreshTogether(tabs));
}
