import AxeBuilder from "@axe-core/playwright";
import { test, expect, login, firstProperty } from "./fixtures";
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});
for (const path of [
  "/",
  "/login",
  "/register",
  "/properties",
  "/developers",
  "/saved",
])
  test(`public accessibility ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
test("property inquiry and report forms have accessible labels", async ({
  page,
  request,
}) => {
  const property = await firstProperty(request);
  await page.goto(`/properties/${property.slug}`);
  await page.getByRole("button", { name: "Report a problem" }).click();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
test("administration controls have accessible labels", async ({ page }) => {
  await login(page, "admin@example.test");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
