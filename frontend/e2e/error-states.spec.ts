import { test, expect } from "./fixtures";
test("network failures remain visible and a retry recovers real results", async ({
  page,
}) => {
  await page.route("**/api/v1/properties?**", (route) => route.abort());
  await page.goto("/properties");
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toBeVisible({ timeout: 20000 });
  await page.unroute("**/api/v1/properties?**");
  await page.getByRole("button", { name: /retry|try again/i }).click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
test("unknown and invalid management links do not expose client data", async ({
  page,
}) => {
  await page.goto("/viewings/manage?token=invalid");
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveText("This viewing link is invalid.");
});
