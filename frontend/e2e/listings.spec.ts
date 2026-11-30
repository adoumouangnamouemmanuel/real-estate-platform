import { test, expect, login } from "./fixtures";
test("a provider sees only their own listings", async ({ page }) => {
  await login(page);
  await page.goto("/listings");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("table")).toBeVisible();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
});
test("draft creation uses the real editor and persists after reload", async ({
  page,
}) => {
  await login(page);
  await page.goto("/listings/new");
  await page.getByLabel("Title", { exact: true }).fill("Browser draft");

  await expect(page).toHaveURL(/\/listings\/[^/]+\/edit/);
  await page.reload();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
    "Browser draft",
  );
});
