import { test, expect, login } from "./fixtures";
for (const path of [
  "/dashboard",
  "/listings",
  "/appointments",
  "/notifications",
  "/analytics",
  "/profile",
  "/account",
  "/admin",
])
  test(`anonymous access to ${path} requires sign-in`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login\?redirect=/);
  });
test("a client cannot enter the developer dashboard", async ({ page }) => {
  await login(page, "client@example.test");
  await page.goto("/listings");
  await expect(page).toHaveURL(/forbidden/);
});
test("admin and developer navigation remain separate", async ({ page }) => {
  await login(page, "admin@example.test");
  await expect(
    page.getByRole("heading", { name: "Administration", exact: true }),
  ).toBeVisible();
  await page.goto("/listings");
  await expect(page).toHaveURL(/forbidden/);
});
