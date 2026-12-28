import { expect, test } from "@playwright/test";
import { mailCodeFor } from "./support/mail-code";

const LOGO = "e2e/fixtures/logo.png";

test("signs up, verifies with the code, and adds the business details and a logo", async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@example.com`;
  const account = page.getByRole("button", { name: /^Account:/ });

  await page.goto("/sign-up");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name (optional)").fill("Okafor");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  const code = await mailCodeFor(email);
  await page.getByRole("textbox", { name: /Code/ }).first().click();
  await page.keyboard.type(code);

  await expect(page.getByRole("heading", { name: "Add your business details" })).toBeVisible();
  await page.getByLabel("Business name").fill("Okafor Studio");
  await page.getByLabel("Website").fill("okafor.studio");
  await page.getByRole("combobox", { name: "Country" }).fill("Nigeria");
  await page.getByRole("option", { name: "Nigeria", exact: true }).click();

  await page.getByLabel("Choose a logo").setInputFiles(LOGO);
  await expect(page.getByRole("button", { name: "Remove logo" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
  await expect(account).toContainText("Okafor Studio");
  await expect(page.getByRole("link", { name: "Verify email" })).toBeHidden();

  await page.goto("/settings/business");
  await expect(page.getByLabel("Business name")).toHaveValue("Okafor Studio");
  await expect(page.getByLabel("Website")).toHaveValue("https://okafor.studio");
  await expect(page.getByRole("combobox", { name: "Country" })).toHaveValue("Nigeria");
  await expect(page.getByRole("button", { name: "Change logo" })).toBeVisible();
});
