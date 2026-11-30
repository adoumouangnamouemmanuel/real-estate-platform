import { test, expect, login } from "./fixtures";
test("analytics renders real portfolio and viewing data without a mock fallback", async ({
  page,
}) => {
  await login(page);
  await page.goto("/analytics");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
  await expect(page.getByText("Total Listings", { exact: true })).toBeVisible();
});
