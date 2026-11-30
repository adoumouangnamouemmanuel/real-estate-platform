import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import frUi from "../public/locales/fr/ui.json";
import { test, expect, login } from "./fixtures";
const french: Record<string, string> = frUi;
const photo = {
  name: "synthetic-photo.png",
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAD0lEQVQImWP4jwMwDC0JALoev0GybL49AAAAAElFTkSuQmCC",
    "base64",
  ),
};
for (const language of ["en", "fr"] as const) {
  test(`avatar and company logo upload, preview and removal work in ${language}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(150000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const ui = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    await login(page);
    if (language === "fr") {
      await page
        .locator("header")
        .getByRole("button", { name: "English", exact: true })
        .click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    await page.waitForLoadState("networkidle");
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");
    const fullName = page.getByLabel(ui("Full name"), { exact: true });
    await expect(fullName).toBeVisible();
    const business = await page
      .getByLabel(ui("Business name"), { exact: true })
      .inputValue();
    for (const kind of ["avatar", "logo"] as const) {
      const label = ui(kind === "avatar" ? "Profile photo" : "Company logo");
      const region = page.getByRole("region", { name: label, exact: true });
      await region.getByLabel(label, { exact: true }).setInputFiles(photo);
      const dialog = page.getByRole("dialog");
      await expect(
        dialog.getByRole("img", { name: ui("Image preview") }),
      ).toBeVisible();
      if (kind === "avatar") {
        await dialog.getByLabel(ui("Zoom"), { exact: true }).focus();
        await page.keyboard.press("ArrowRight");
        await expect(
          dialog.getByLabel(ui("Zoom"), { exact: true }),
        ).toHaveValue("1.05");
      }
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`${language}-${kind}-preview.png`),
      });
      const response = page.waitForResponse(
        (r) =>
          r.url().endsWith(`/account/images/${kind}`) &&
          r.request().method() === "POST",
      );
      await dialog
        .getByRole("button", { name: ui("Upload image"), exact: true })
        .click();
      expect((await response).status()).toBe(201);
      await expect(dialog).toHaveCount(0);
      await expect(region.getByRole("img", { name: label })).toHaveJSProperty(
        "naturalWidth",
        512,
      );
      await expect(
        page.getByRole("button", { name: ui("Save profile"), exact: true }),
      ).toBeDisabled();
    }
    await page.waitForLoadState("networkidle");
    await page.locator('a[href^="/developers/"]').first().click();
    await expect(page).toHaveURL(/\/developers\//, { timeout: 15000 });
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("img", { name: `${business} logo`, exact: true }),
    ).toBeVisible();
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");
    for (const label of [ui("Profile photo"), ui("Company logo")]) {
      const region = page.getByRole("region", { name: label, exact: true });
      await region
        .getByRole("button", { name: ui("Remove image"), exact: true })
        .click();
      const response = page.waitForResponse(
        (r) =>
          r.url().includes("/account/images/") &&
          r.request().method() === "DELETE",
      );
      await page
        .getByRole("dialog")
        .getByRole("button", { name: ui("Remove image"), exact: true })
        .click();
      expect((await response).status()).toBe(200);
      await expect(region.getByRole("img")).toHaveCount(0);
    }
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await page.screenshot({
      path: testInfo.outputPath(`${language}-profile.png`),
    });
  });

  test(`Burkina rich listing creation and publication persist in ${language}`, async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(180000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const ui = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    const loginResponse = page.waitForResponse(
      (r) => r.url().endsWith("/auth/login") && r.request().method() === "POST",
    );
    await login(page);
    const session = z
      .object({ data: z.object({ accessToken: z.string() }) })
      .parse(await (await loginResponse).json()).data;
    if (language === "fr") {
      await page
        .locator("header")
        .getByRole("button", { name: "English", exact: true })
        .click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    await page.waitForLoadState("networkidle");
    await page.goto("/listings/new");
    await page.waitForLoadState("networkidle");
    await expect(page.getByLabel(ui("Country"), { exact: true })).toHaveValue(
      "BF",
    );
    await expect(page.getByLabel(ui("Currency"), { exact: true })).toHaveValue(
      "XOF",
    );
    const title = `Pilot ${language} ${randomUUID().slice(0, 8)}`;
    await page.getByLabel(ui("Title"), { exact: true }).fill(title);
    await page
      .getByLabel(ui("Description"), { exact: true })
      .fill(
        "A complete synthetic pilot listing with a courtyard, spacious rooms and reliable access. ".repeat(
          30,
        ),
      );
    await page
      .getByLabel(ui("Listing type"), { exact: true })
      .selectOption("RENT");
    await page.getByLabel(ui("City"), { exact: true }).fill("Saaba");
    await page.getByLabel(ui("District"), { exact: true }).fill("Secteur 4");
    await page
      .getByLabel(ui("Region or province (optional)"), { exact: true })
      .fill("Kadiogo");
    await page
      .getByLabel(ui("Address"), { exact: true })
      .fill("Near the school, synthetic directions");
    await page.getByLabel(ui("Rent"), { exact: true }).fill("150000");
    await page
      .getByLabel(ui("Rental period"), { exact: true })
      .selectOption("MONTH");
    await page
      .getByLabel(ui("Additional fees and payment terms"), { exact: true })
      .fill("Two months deposit. No other fees.");
    await page.getByLabel(ui("Bedrooms"), { exact: true }).fill("13");
    await page
      .getByLabel(ui("Building size (m²)"), { exact: true })
      .fill("250");
    await page.getByLabel(ui("Land size (m²)"), { exact: true }).fill("600");
    await page
      .getByLabel(ui("Furnishing"), { exact: true })
      .selectOption("FURNISHED");
    await page
      .getByLabel(ui("Water supply"), { exact: true })
      .selectOption("BOREHOLE");
    await page
      .getByLabel(ui("Deposit (months of rent)"), { exact: true })
      .fill("2");
    await page
      .getByRole("button", { name: ui("Add another detail"), exact: true })
      .click();
    await page
      .getByLabel(ui("Detail label"), { exact: true })
      .fill("Ceiling height");
    await page
      .getByLabel(ui("Detail value"), { exact: true })
      .fill("3.2 metres");
    await page.screenshot({
      path: testInfo.outputPath(`${language}-details.png`),
    });
    await page.locator('input[type="file"]').setInputFiles(photo);
    await expect(
      page.getByRole("img", { name: ui("Cover photo"), exact: true }),
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    if (testInfo.project.name.startsWith("mobile")) {
      await page.setViewportSize({ width: 320, height: 844 });
      await page.evaluate(() => {
        document.documentElement.style.fontSize = "150%";
      });
      await page
        .getByRole("button", { name: ui("Listing actions"), exact: true })
        .click();
      await expect(
        page.getByRole("menuitem", {
          name: ui("Back to My Properties"),
          exact: true,
        }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("menu")).toHaveCount(0);
      await page.screenshot({
        path: testInfo.outputPath(`${language}-editor-large-text.png`),
      });
    }
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    await page
      .getByRole("button", { name: ui("Publish"), exact: true })
      .click();
    await expect(page).toHaveURL(/\/listings$/, { timeout: 15000 });
    const portfolio = await request.get(
      `http://localhost:4000/api/v1/developers/me/listings?q=${encodeURIComponent(title)}`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } },
    );
    const item = z
      .object({
        data: z.object({
          items: z.array(
            z.object({
              slug: z.string(),
              city: z.string(),
              countryCode: z.string(),
              bedrooms: z.number(),
            }),
          ),
        }),
      })
      .parse(await portfolio.json()).data.items[0];
    expect(item.city).toBe("Saaba");
    expect(item.countryCode).toBe("BF");
    expect(item.bedrooms).toBe(13);
    await page.waitForLoadState("networkidle");
    await page.goto(`/properties/${item.slug}`);
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("heading", {
        name: ui("Property specifications"),
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText("3.2 metres", { exact: true })).toBeVisible();
    await expect(
      page.getByText(ui("Fully furnished"), { exact: true }),
    ).toBeVisible();
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`${language}-public-property.png`),
      fullPage: true,
    });
  });
}
