import { test, expect, login } from "./fixtures";
import { randomUUID } from "node:crypto";
test("a complete listing publishes from the actual editor with a decoded upload and explicit pricing", async ({
  page,
}) => {
  await login(page);
  await page.goto("/listings/new");
  const title = `Browser publication ${randomUUID().slice(0, 8)}`;
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page
    .getByLabel("Description", { exact: true })
    .fill("A synthetic browser publication with complete details.");
  await page.getByLabel("Listing type", { exact: true }).selectOption("SALE");
  await page.getByLabel("Category", { exact: true }).selectOption("house");
  await page.getByLabel("Country", { exact: true }).selectOption("GH");
  await page.getByLabel("City", { exact: true }).fill("Accra");
  await page.getByLabel("Address", { exact: true }).fill("Synthetic address");
  await page.getByLabel("Price", { exact: true }).fill("1500");
  await page.getByLabel("Currency", { exact: true }).selectOption("GHS");
  await page
    .getByLabel("Additional fees and payment terms")
    .fill("No additional fees");
  const buffer = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAD0lEQVQImWP4jwMwDC0JALoev0GybL49AAAAAElFTkSuQmCC",
    "base64",
  );
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer });
  await expect(page.getByRole("img", { name: "Cover photo" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    )
    .toBe(true);
  await page
    .getByRole("button", { name: /publish/i })
    .first()
    .click();
  await expect(page).toHaveURL(/\/listings$/);
  const tableView = page.getByRole("button", {
    name: "Table view",
    exact: true,
  });
  const mobile = (page.viewportSize()?.width ?? 1280) < 768;
  if (!mobile) await tableView.click();
  const listing = page
    .locator("main")
    .getByRole(mobile ? "listitem" : "row")
    .filter({ hasText: title });
  await expect(listing).toContainText("Active");
  await expect(listing.locator("img").first()).toHaveJSProperty(
    "naturalWidth",
    8,
  );
  await page.reload();
  if (!mobile) await tableView.click();
  await expect(listing).toContainText("Active");
});
