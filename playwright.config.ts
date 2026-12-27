import { defineConfig, devices } from "@playwright/test";

const url = "http://localhost:5173";

export default defineConfig({
  testDir: "./e2e",
  // One worker: the API limits sign-ins and refreshes per address.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url, trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev",
    url,
    reuseExistingServer: true,
    env: { VITE_API_URL: "http://localhost:3000" },
  },
});
