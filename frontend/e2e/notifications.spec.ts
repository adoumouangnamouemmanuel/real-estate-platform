import { test, expect, login } from "./fixtures";
test("notification read operations use the real inbox", async ({ page }) => {
  await login(page);
  await page.goto("/notifications");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
  const mark = page.getByRole("button", {
    name: "Mark all as read",
    exact: true,
  });
  if (await mark.isEnabled()) await mark.click();
  await expect(mark).toBeDisabled();
});
