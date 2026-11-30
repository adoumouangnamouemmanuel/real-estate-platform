import { test, expect, login, password, mailText } from "./fixtures";
import { randomUUID } from "node:crypto";
test("invalid credentials stay on the sign-in form", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill("a@example.test");
  await page.getByLabel("Password", { exact: true }).fill("incorrect-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toContainText(/Invalid email or password/i);
});
test("a real session survives a page reload and logout removes access", async ({
  page,
}) => {
  await login(page);
  await page.reload();
  await expect(page).toHaveURL(/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await page.goto("/listings");
  await expect(page).toHaveURL(/login/);
});
test("a property seeker can create an account", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel("Full name", { exact: true }).fill("Browser client");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`browser-${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByLabel(/I agree to the Terms/).check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL("/");
});

test("password recovery delivers a real single-use link and permits a new sign-in", async ({
  page,
  request,
}) => {
  const email = "browser-recovery-" + randomUUID() + "@example.test";
  const registered = await request.post(
    "http://localhost:4000/api/v1/auth/register",
    { data: { fullName: "Recovery browser", email, password } },
  );
  expect(registered.status()).toBe(201);
  await page.goto("/forgot-password");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByRole("button", { name: "Send reset link", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Check your email" }),
  ).toBeVisible();
  const token = (await mailText(request, email)).match(
    /token=([a-f0-9]{64})/,
  )?.[1];
  expect(token).toBeTruthy();
  await page.goto("/reset-password?token=" + token);
  await page
    .getByLabel("New password", { exact: true })
    .fill("Browser-new-password-123!");
  await page
    .getByLabel("Confirm new password", { exact: true })
    .fill("Browser-new-password-123!");
  await page
    .getByRole("button", { name: "Reset password", exact: true })
    .click();
  await expect(page).toHaveURL(/login.*reset=success/);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Browser-new-password-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL("/");
  // Authenticated visitors are redirected out of the auth route group.
  // Check the consumed link as an anonymous visitor, who can see its error state.
  const loggedOut = page.waitForResponse(
    (response) =>
      response.url().endsWith("/auth/logout") && response.status() === 200,
  );
  await page
    .locator("header")
    .getByRole("button", { name: /Account menu/ })
    .click();
  await page.getByRole("menuitem", { name: /log out/i }).click();
  await loggedOut;
  await page.goto("/reset-password?token=" + token);
  await expect(
    page.getByText(/invalid|already been used/i).first(),
  ).toBeVisible();
});

test("a provider registers pending and an administrator records approval", async ({
  page,
}) => {
  const business = "Browser provider " + randomUUID().slice(0, 8);
  await page.goto("/register");
  await page.getByLabel("Account type").selectOption("PROPERTY_DEVELOPER");
  await page.getByLabel("Business name").fill(business);
  await page.getByLabel("City of operation").selectOption("Accra");
  await page
    .getByLabel("WhatsApp number with country code")
    .fill("+233200000001");
  await page.getByLabel(/I agree to receive property inquiries/).check();
  await page.getByLabel("Full name", { exact: true }).fill("Browser provider");
  await page
    .getByLabel("Email", { exact: true })
    .fill("provider-" + randomUUID() + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByLabel(/I agree to the Terms/).check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/dashboard/);
  await page.getByRole("button", { name: /Account menu/ }).click();
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await login(page, "admin@example.test");
  await page.getByRole("button", { name: "Providers", exact: true }).click();
  const row = page.getByRole("article").filter({ hasText: business });
  await expect(row).toContainText("Pending review");
  await row.getByRole("button", { name: "Approve", exact: true }).click();
  await page
    .getByLabel("Decision reason")
    .fill("Reviewed synthetic provider application");
  await page
    .getByRole("button", { name: "Confirm decision", exact: true })
    .click();
  await expect(row).toContainText("Approved");
});
