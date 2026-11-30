import { z } from "zod";
import { randomUUID } from "node:crypto";
import { test, expect, login, password } from "./fixtures";
test("the developer dashboard loads server aggregates and survives refresh", async ({
  page,
  request,
}) => {
  const base = "http://localhost:4000/api/v1";
  const signedIn = await request.post(base + "/auth/login", {
    data: { email: "a@example.test", password },
  });
  expect(signedIn.status()).toBe(200);
  const { accessToken } = z
    .object({ data: z.object({ accessToken: z.string() }) })
    .parse(await signedIn.json()).data;
  const portfolio = await request.get(
    base + "/developers/me/listings?pageSize=100",
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  expect(portfolio.status()).toBe(200);
  const own = z
    .object({
      data: z.object({
        items: z.array(z.object({ id: z.string(), status: z.string() })),
      }),
    })
    .parse(await portfolio.json())
    .data.items.find((property) => property.status === "ACTIVE");
  if (!own)
    throw new Error("Expected an active listing owned by the test provider");
  const viewing = await request.post(base + "/viewings", {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      propertyId: own.id,
      clientName: "Dashboard regression guest",
      clientEmail: `${randomUUID()}@example.test`,
      scheduledFor: new Date(Date.now() + 86400000).toISOString(),
      consent: true,
    },
  });
  expect(viewing.status()).toBe(202);
  const signedOut = await request.post(base + "/auth/logout", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Origin: "http://localhost:3000",
    },
  });
  expect(signedOut.status()).toBe(200);
  await login(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(
    page.locator('[role="alert"]:not(#__next-route-announcer__)'),
  ).toHaveCount(0);
  await expect(page.getByText(/^\d+ pending viewing requests/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/^\d+ pending viewing requests/)).toBeVisible();
  await expect(page.locator('main [role="alert"]')).toHaveCount(0);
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
