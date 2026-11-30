import { test, expect, firstProperty, mailText } from "./fixtures";
import { randomUUID } from "node:crypto";
test("a guest requests a viewing, receives an actual email, and cancels through its private link", async ({
  page,
  request,
}) => {
  const property = await firstProperty(request);
  const email = `viewing-${randomUUID()}@example.test`;
  await page.goto(`/properties/${property.slug}`);
  await page.getByLabel("Your name", { exact: true }).fill("Browser guest");
  await page.getByLabel("Email", { exact: true }).fill(email);
  const date = new Date(Date.now() + 86400000);
  await page
    .getByLabel("Preferred date and time")
    .fill(
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}T12:00`,
    );
  await page.getByLabel(/I agree that Lumavok/).check();
  await page
    .getByRole("button", { name: "Request viewing", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Viewing requested" }),
  ).toBeVisible();
  const text = await mailText(request, email);
  const token = text.match(/token=([a-f0-9]{64})/)?.[1];
  expect(token).toBeTruthy();
  await page.goto(`/viewings/manage?token=${token}`);
  await expect(
    page.getByText("Status: REQUESTED", { exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Cancel viewing", exact: true })
    .click();
  await expect(
    page.getByText("Status: CANCELLED", { exact: true }),
  ).toBeVisible();
});
test("contact opens the actual provider link with a usable popup fallback", async ({
  page,
  request,
  context,
}) => {
  await context.route("https://wa.me/**", (route) => route.abort());
  const property = await firstProperty(request);
  await page.goto(`/properties/${property.slug}`);
  await page
    .getByRole("button", { name: "Contact on WhatsApp", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Continue to WhatsApp" }),
  ).toHaveAttribute("href", /^https:\/\/wa\.me\/233200000000\?/);
});
