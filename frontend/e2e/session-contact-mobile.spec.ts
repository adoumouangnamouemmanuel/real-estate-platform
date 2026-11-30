import AxeBuilder from "@axe-core/playwright";
import frUi from "../public/locales/fr/ui.json";
import { test, expect, login, firstProperty } from "./fixtures";

test("shared refresh cookies survive simultaneous tab reloads", async ({
  page,
  context,
}) => {
  await login(page);
  const second = await context.newPage();
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      await Promise.all([page.reload(), second.goto("/dashboard")]);
      for (const tab of [page, second]) {
        await expect(tab).toHaveURL(/\/dashboard$/);
        await expect(
          tab.getByRole("button", { name: /Account menu for/ }),
        ).toBeVisible();
      }
    }
  } finally {
    await second.close();
  }
});

test("a failed session restore offers retry instead of redirecting to login", async ({
  page,
}) => {
  await login(page);
  await page.route("**/auth/refresh", (route) =>
    route.abort("internetdisconnected"),
  );
  await page.reload();
  await expect(
    page.getByText("Couldn't restore your session.", { exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.unroute("**/auth/refresh");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Account menu for/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test("contact includes the public listing URL and crawlable photo metadata", async ({
  page,
  request,
  context,
}) => {
  await context.route("https://wa.me/**", (route) => route.abort());
  const property = await firstProperty(request);
  const html = await request.get(`/properties/${property.slug}`, {
    headers: { "User-Agent": "WhatsApp/2.24" },
  });
  expect(html.status()).toBe(200);
  expect((await html.text()).split("</head>")[0]).toContain(
    'property="og:image"',
  );
  await page.goto(`/properties/${property.slug}`);
  await page
    .getByRole("button", { name: "Contact on WhatsApp", exact: true })
    .click();
  const link = page.getByRole("link", {
    name: "Continue to WhatsApp",
    exact: true,
  });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(new URL(href!).searchParams.get("text")).toContain(
    `http://localhost:3000/properties/${property.slug}`,
  );
});

for (const language of ["en", "fr"] as const)
  test(`auth and home photography remains visible in ${language}`, async ({
    page,
  }, testInfo) => {
    await page.context().addCookies([
      {
        name: "lumavok-language",
        value: language,
        url: "http://localhost:3000",
      },
    ]);
    await page.addInitScript(
      (value) => localStorage.setItem("preferred-language", value),
      language,
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    const photo = page.locator("aside img");
    await expect(photo).toBeVisible();
    await expect
      .poll(() =>
        photo.evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`${language}-mobile-login.png`),
      fullPage: true,
    });
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name:
          language === "fr"
            ? frUi["Find your kind of space"]
            : "Find your kind of space",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.locator('a[href="/properties"] img').first(),
    ).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`${language}-mobile-home.png`),
    });
  });
