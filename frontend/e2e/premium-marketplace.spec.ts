import type { Page } from "@playwright/test";
import { z } from "zod";
import { test, expect, login } from "./fixtures";

for (const language of ["en", "fr"] as const) {
  test(`marketplace search and gallery work on mobile in ${language}`, async ({
    page,
    request,
  }, testInfo) => {
    await page.context().addCookies([
      {
        name: "lumavok-language",
        value: language,
        url: "http://localhost:3000",
      },
    ]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const french = language === "fr";
    const navigation = page.getByRole("navigation", {
      name: french
        ? "Navigation mobile du marché immobilier"
        : "Mobile marketplace navigation",
    });
    await expect(navigation).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: french ? "Les nouveautés sur Lumavok" : "New on Lumavok",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: french
          ? "Ouvrir la recherche immobilière"
          : "Open property search",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const search = page.getByRole("search");
    await search
      .getByLabel(
        french
          ? "Rechercher par ville, quartier ou nom du bien"
          : "Search by city, neighborhood, or property name",
        { exact: true },
      )
      .fill("Accra");
    await search
      .getByRole("combobox", {
        name: french ? "Type d’annonce" : "Listing type",
        exact: true,
      })
      .selectOption("SALE");
    await search
      .getByRole("combobox", {
        name: french ? "Type de bien" : "Property type",
        exact: true,
      })
      .selectOption("house");
    await search
      .getByRole("button", {
        name: french ? "Rechercher" : "Search",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/q=Accra&listingType=SALE&category=house/);
    await page
      .getByRole("button", {
        name: french ? "Filtres" : "Filters",
        exact: true,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const response = await request.get(
      "http://localhost:4000/api/v1/properties?q=Synthetic%20listing",
    );
    const property = z
      .object({
        data: z.object({
          items: z.array(z.object({ slug: z.string() })).min(1),
        }),
      })
      .parse(await response.json()).data.items[0];
    await page.goto(`/properties/${property.slug}`);
    await expect(navigation).toHaveCount(0);
    await expect(
      page.getByRole("link", {
        name: french ? "Prendre contact" : "Get in touch",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name: french ? /Voir toutes les photos/ : /Show all photos/,
      })
      .click();
    const gallery = page.getByRole("dialog");
    await expect(gallery).toBeVisible();
    const next = gallery.getByRole("button", {
      name: french ? "Photo suivante" : "Next photo",
      exact: true,
    });
    await expect(next).toHaveCSS("cursor", "pointer");
    await next.click();
    await expect(gallery.getByText(/Photo 2/)).toBeVisible();
    await page.keyboard.press("Escape");
    await page
      .getByRole("link", {
        name: french ? "Prendre contact" : "Get in touch",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/\/developers\/[^/]+#contact$/);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBeTruthy();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBeTruthy();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`home-mobile-viewport-${language}.png`),
    });
    await page.screenshot({
      path: testInfo.outputPath(`home-mobile-${language}.png`),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({
      path: testInfo.outputPath(`home-desktop-viewport-${language}.png`),
    });
    await page.screenshot({
      path: testInfo.outputPath(`home-desktop-${language}.png`),
      fullPage: true,
    });
    await page.goto(`/properties/${property.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: french ? /Voir toutes les photos/ : /Show all photos/,
      }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`detail-desktop-${language}.png`),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`detail-mobile-viewport-${language}.png`),
    });
    await page.screenshot({
      path: testInfo.outputPath(`detail-mobile-${language}.png`),
      fullPage: true,
    });
  });
}

test("mobile account navigation exposes the dashboard and signs out", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await page.goto("/properties");
  const navigation = page.getByRole("navigation", {
    name: "Mobile marketplace navigation",
  });
  await navigation.getByRole("button", { name: /Account menu/ }).click();
  await expect(
    page.getByRole("menuitem", { name: "Dashboard", exact: true }),
  ).toHaveAttribute("href", "/dashboard");
  const logout = page.waitForResponse(
    (response) =>
      response.url().endsWith("/auth/logout") && response.status() === 200,
  );
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  await logout;
  await expect(
    navigation.getByRole("link", { name: "Account", exact: true }),
  ).toHaveAttribute("href", "/login");
});

test("collection arrows scroll actual listings and the desktop header contracts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const track = page.getByRole("region", {
    name: "Properties in New on Lumavok",
    exact: true,
  });
  const next = page.getByRole("button", {
    name: "Next properties in New on Lumavok",
    exact: true,
  });
  await expect(next).toBeEnabled();
  await expect(next).toHaveCSS("cursor", "pointer");
  await next.click();
  await expect
    .poll(() => track.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);
  const previous = page.getByRole("button", {
    name: "Previous properties in New on Lumavok",
    exact: true,
  });
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect
    .poll(() => track.evaluate((element) => element.scrollLeft))
    .toBeLessThan(3);
  await page.evaluate(() => window.scrollTo(0, 600));
  await expect(
    page
      .locator("[data-marketplace-header]")
      .getByRole("button", { name: "Open property search", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(
    page.locator("[data-marketplace-header]").getByRole("search"),
  ).toBeVisible();
});

for (const language of ["en", "fr"] as const) {
  test(`large text preserves marketplace controls without page overflow in ${language}`, async ({
    page,
    request,
  }) => {
    await page.context().addCookies([
      {
        name: "lumavok-language",
        value: language,
        url: "http://localhost:3000",
      },
    ]);
    await page.addInitScript(() =>
      localStorage.setItem(
        "lumavok:preferences",
        JSON.stringify({
          theme: "light",
          fontSize: "150",
          contrast: "high",
          motion: "reduced",
          lineSpacing: "standard",
          letterSpacing: "standard",
        }),
      ),
    );
    for (const route of ["/", "/properties"]) {
      await page.goto(route);
      await expect(page.getByRole("article").first()).toBeVisible();
      for (const width of [320, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 1000 });
        await expectNoPageOverflow(page);
      }
    }
    const response = await request.get(
      "http://localhost:4000/api/v1/properties?q=Synthetic%20listing",
    );
    const listing = z
      .object({
        data: z.object({
          items: z.array(z.object({ slug: z.string() })).min(1),
        }),
      })
      .parse(await response.json()).data.items[0];
    await page.goto(`/properties/${listing.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const width of [320, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await expectNoPageOverflow(page);
    }
  });
}

async function expectNoPageOverflow(page: Page) {
  const layout = await page.evaluate(() => ({
    viewport: innerWidth,
    scroll: document.documentElement.scrollWidth,
    overflowing: [...document.querySelectorAll("main *")]
      .map((element) => ({
        tag: element.tagName,
        className: element.getAttribute("class"),
        right: element.getBoundingClientRect().right,
        text: element.textContent?.slice(0, 60),
      }))
      .filter((element) => element.right > innerWidth + 1)
      .slice(0, 20),
  }));
  expect(layout.scroll, JSON.stringify(layout)).toBeLessThanOrEqual(
    layout.viewport,
  );
}
