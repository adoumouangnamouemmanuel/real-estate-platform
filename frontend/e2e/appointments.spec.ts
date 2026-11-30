import { z } from "zod";
import { test, expect, login, firstProperty } from "./fixtures";
import { randomUUID } from "node:crypto";
test("a guest request appears in the correct provider appointment table", async ({
  page,
  request,
}) => {
  const property = await firstProperty(request);
  const name = `Guest ${randomUUID().slice(0, 8)}`;
  const response = await request.post("http://localhost:4000/api/v1/viewings", {
    headers: { "Idempotency-Key": randomUUID() },
    data: {
      propertyId: property.id,
      clientName: name,
      clientEmail: `${randomUUID()}@example.test`,
      scheduledFor: new Date(Date.now() + 86400000).toISOString(),
      consent: true,
    },
  });
  expect(response.status()).toBe(202);
  const detail = z
    .object({ data: z.object({ developer: z.object({ name: z.string() }) }) })
    .parse(
      await (
        await request.get(
          `http://localhost:4000/api/v1/properties/${property.slug}`,
        )
      ).json(),
    );
  await login(
    page,
    detail.data.developer.name.endsWith("b")
      ? "b@example.test"
      : "a@example.test",
  );
  await page.goto("/appointments");
  await page.getByPlaceholder("Client or property…").fill(name);
  await expect(page.getByText(name, { exact: true })).toBeVisible();
});
