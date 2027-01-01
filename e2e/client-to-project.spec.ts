import { expect, test, type Page } from "@playwright/test";

const signUp = async (page: Page) => {
  await page.goto("/sign-up");
  await page.getByLabel("First name").fill("Ada");
  await page.getByLabel("Last name (optional)").fill("Okafor");
  await page.getByLabel("Email").fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel("Password", { exact: true }).fill("correct horse battery");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "Verify your email" })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "Add your business details" })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
};

test("adds a client, finds them by search, edits, archives and restores them", async ({ page }) => {
  const menu = page.getByRole("link", { name: "Clients", exact: true });
  const filters = page.getByRole("navigation", { name: "Status" });
  const search = page.getByRole("searchbox", { name: "Search clients" });
  const row = (name: string) => page.getByRole("row").filter({ hasText: name });
  const title = (name: string) => page.getByRole("heading", { name, level: 1 });

  const addClient = async (company: string, email: string) => {
    await menu.click();
    await page.getByRole("link", { name: "New client" }).click();
    await page.getByLabel("Company name").fill(company);
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByRole("button", { name: "Add client" }).click();
    await expect(title(company)).toBeVisible();
  };

  await signUp(page);

  await menu.click();
  await expect(page.getByText("No active clients")).toBeVisible();
  await addClient("Harbour Coffee", "dan@harbour.example");
  await addClient("Northwind Books", "mia@northwind.example");

  await menu.click();
  await expect(row("Northwind Books")).toBeVisible();
  await search.fill("dan@harbour");
  await expect(row("Northwind Books")).toBeHidden();
  await page.getByRole("link", { name: "Harbour Coffee" }).click();
  await expect(title("Harbour Coffee")).toBeVisible();

  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("dan@harbour.example");
  await page.getByLabel("Company name").fill("Harbour Roasters");
  await page.getByRole("combobox", { name: "Country" }).fill("Nigeria");
  await page.getByRole("option", { name: "Nigeria", exact: true }).click();
  await page.getByLabel("Private notes").fill("Pays on Fridays.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(title("Harbour Roasters")).toBeVisible();

  await page.reload();
  await expect(title("Harbour Roasters")).toBeVisible();
  await expect(page.getByText("Nigeria")).toBeVisible();
  await expect(page.getByText("Pays on Fridays.")).toBeVisible();

  await page.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();
  await menu.click();
  await expect(row("Northwind Books")).toBeVisible();
  await expect(row("Harbour Roasters")).toBeHidden();
  await filters.getByRole("link", { name: "Archived" }).click();
  await expect(row("Harbour Roasters")).toContainText("Archived");

  await page.getByRole("link", { name: "Harbour Roasters" }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByRole("button", { name: "Archive" })).toBeVisible();
  await menu.click();
  await expect(row("Harbour Roasters")).toBeVisible();
});
