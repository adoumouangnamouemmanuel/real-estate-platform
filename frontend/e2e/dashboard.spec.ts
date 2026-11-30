import { test, expect, login } from "./fixtures";
test("the developer dashboard loads server aggregates and survives refresh", async ({
  page,
}) => {
  await login(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
test("a developer can return to the public marketplace without signing out", async ({
  page,
}) => {
  await login(page);
  await page.goto("/properties");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page
    .locator("header")
    .getByRole("button", { name: /Account menu/ })
    .click();
  await expect(page.getByRole("menuitem", { name: /log out/i })).toBeVisible();
});
