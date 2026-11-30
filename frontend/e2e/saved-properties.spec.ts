import { test, expect, login, firstProperty } from "./fixtures";
test("anonymous visitors receive an honest sign-in prompt", async ({
  page,
}) => {
  await page.goto("/saved");
  await expect(
    page.getByText("Sign in to save properties to your account."),
  ).toBeVisible();
});
test("saved properties persist across reloads for the authenticated account", async ({
  page,
  request,
}) => {
  await login(page, "client@example.test");
  const property = await firstProperty(request);
  await page.goto(`/properties/${property.slug}`);
  const save = page
    .getByRole("button", {
      name: `Save ${property.title}`,
      exact: true,
    })
    .first();
  if (await save.isVisible()) {
    await save.click();
    await expect(
      page
        .getByRole("button", {
          name: `Remove ${property.title} from saved properties`,
          exact: true,
        })
        .first(),
    ).toHaveAttribute("aria-pressed", "true");
  }
  await page.goto("/saved");
  await expect(page.getByText(/linked to your account/)).toBeVisible();
  await expect(
    page.getByRole("link", { name: property.title, exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("link", { name: property.title, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: `Remove ${property.title} from saved properties`,
      exact: true,
    })
    .first()
    .click();
  await expect(
    page.getByRole("link", { name: property.title, exact: true }),
  ).not.toBeVisible();
});
