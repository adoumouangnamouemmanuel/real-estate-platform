import {
  expect,
  test as base,
  type Page,
  type APIRequestContext,
} from "@playwright/test";
import { z } from "zod";
export const test = base.extend({
  page: async ({ page }, runWithPage) => {
    await page
      .context()
      .addCookies([
        { name: "lumavok-language", value: "en", url: "http://localhost:3000" },
      ]);
    await page.addInitScript(() =>
      localStorage.setItem("preferred-language", "en"),
    );
    await runWithPage(page);
  },
});
export { expect };
export const password = "Synthetic-test-password-123!";
export async function login(page: Page, email = "a@example.test") {
  await page.goto("/login");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  const response = page.waitForResponse(
    (response) =>
      response.url().endsWith("/auth/login") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  expect((await response).status()).toBe(200);
  await expect(page).toHaveURL(
    email === "admin@example.test"
      ? /\/admin$/
      : email === "client@example.test"
        ? /\/$/
        : /\/dashboard$/,
    { timeout: 15000 },
  );
}
const property = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
});
export async function firstProperty(request: APIRequestContext) {
  const response = await request.get("http://localhost:4000/api/v1/properties");
  expect(response.ok()).toBeTruthy();
  return z
    .object({ data: z.object({ items: z.array(property) }) })
    .parse(await response.json()).data.items[0];
}
export async function mailText(request: APIRequestContext, email: string) {
  let text = "";
  await expect
    .poll(
      async () => {
        const messages = z
          .object({
            messages: z.array(
              z.object({
                ID: z.string(),
                To: z.array(z.object({ Address: z.string() })),
              }),
            ),
          })
          .parse(
            await (
              await request.get("http://127.0.0.1:15434/api/v1/messages")
            ).json(),
          );
        const found = messages.messages.find((m) =>
          m.To.some((to) => to.Address === email),
        );
        if (found)
          text = z
            .object({ Text: z.string() })
            .parse(
              await (
                await request.get(
                  `http://127.0.0.1:15434/api/v1/message/${found.ID}`,
                )
              ).json(),
            ).Text;
        return !!text;
      },
      { timeout: 15000 },
    )
    .toBeTruthy();
  return text;
}
