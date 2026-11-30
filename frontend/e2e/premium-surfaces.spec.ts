import AxeBuilder from "@axe-core/playwright";
import frUi from "../public/locales/fr/ui.json";
import { test, expect, login } from "./fixtures";

const french: Record<string, string> = frUi;

for (const language of ["en", "fr"] as const) {
  test(`premium account and public surfaces work in ${language}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(150000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const text = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await login(page);
    if (language === "fr") {
      await page
        .locator("header")
        .getByRole("button", { name: "English", exact: true })
        .click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    async function capture(name: string) {
      await page.waitForLoadState("networkidle");
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
      await page.evaluate(async () => {
        await Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => {})),
        );
      });
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(result.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`${language}-${name}.png`),
        fullPage: true,
      });
    }
    await page.waitForLoadState("networkidle");
    const profileLink = page.locator('a[href="/profile"]:visible').first();
    if (await profileLink.count()) await profileLink.click();
    else {
      await page
        .getByRole("navigation", { name: text("Dashboard"), exact: true })
        .getByRole("button", { name: new RegExp(`^${text("More")}`) })
        .click();
      await page.getByRole("dialog").locator('a[href="/profile"]').click();
    }
    await expect(
      page.getByLabel(text("Email"), { exact: true }),
    ).toHaveAttribute("readonly", "");
    const bio = page.getByLabel(text("About your business"), { exact: true });
    const originalBio = await bio.inputValue();
    await bio.fill(`Premium profile ${language}`);
    await page.locator('a[href^="/developers/"]').first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: text("Stay"), exact: true }).click();
    await expect(bio).toHaveValue(`Premium profile ${language}`);
    async function saveProfile() {
      const response = page.waitForResponse(
        (response) =>
          response.url().endsWith("/account/profile") &&
          response.request().method() === "PATCH",
      );
      await page
        .getByRole("button", { name: text("Save profile"), exact: true })
        .click();
      expect((await response).status()).toBe(200);
      await page.waitForLoadState("networkidle");
    }
    await saveProfile();
    await expect(
      page.getByRole("button", { name: text("Save profile"), exact: true }),
    ).toBeDisabled();
    await capture("profile");
    await bio.fill(originalBio);
    await saveProfile();
    await expect(
      page.getByRole("button", { name: text("Save profile"), exact: true }),
    ).toBeDisabled();
    await page.locator('a[href^="/developers/"]').first().click();
    await expect(page).toHaveURL(/\/developers\//);
    await capture("public-profile");
    await expect(page.locator('a[href="mailto:"]')).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    await page.goto("/developers");
    await expect(
      page.getByLabel(text("Location"), { exact: true }),
    ).toBeVisible();
    await page.getByLabel(text("Sort by"), { exact: true }).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await capture("directory");
    await page.goto("/saved");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({
      timeout: 15000,
    });
    await capture("favorites");
    expect(errors).toEqual([]);
  });

  test(`premium authentication forms work in ${language}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/login");
    const text = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    if (language === "fr") {
      await page.getByRole("button", { name: "English", exact: true }).click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await page
      .getByRole("button", { name: text("Sign in"), exact: true })
      .click();
    await expect(
      page.getByLabel(text("Email"), { exact: true }),
    ).toHaveAttribute("aria-invalid", "true");
    for (const path of ["/login", "/register"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      if (path === "/login")
        await expect(
          page.getByText(text("Sign in to your Lumavok account."), {
            exact: true,
          }),
        ).toBeVisible();
      const accountLink = page.getByRole("link", {
        name: text(path === "/login" ? "Sign up" : "Sign in"),
        exact: true,
      });
      await expect(accountLink).toBeVisible();
      await expect(accountLink).not.toHaveCSS("color", "rgb(255, 255, 255)");
      await page.waitForLoadState("networkidle");
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(result.violations).toEqual([]);
      await page.screenshot({
        path: testInfo.outputPath(`${language}-${path.slice(1)}.png`),
        fullPage: true,
      });
    }
    await page.setViewportSize({ width: 320, height: 844 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
    });
    await page
      .getByRole("button", {
        name: text("Appearance: {{value0}}").replace(
          "{{value0}}",
          text("System"),
        ),
        exact: true,
      })
      .click();
    await page
      .getByRole("menuitemradio", { name: text("Dark"), exact: true })
      .click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      )
      .toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
    await page.screenshot({
      path: testInfo.outputPath(`${language}-register-dark-large-text.png`),
      fullPage: true,
    });
  });

  test(`personal account editing persists in ${language}`, async ({ page }) => {
    await login(page, "client@example.test");
    const text = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    if (language === "fr") {
      await page
        .locator("header")
        .getByRole("button", { name: "English", exact: true })
        .click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    await page
      .getByRole("button", {
        name: new RegExp(
          text("Account menu for {{value0}}").replace("{{value0}}", ".*"),
        ),
      })
      .click();
    await page
      .getByRole("menuitem", { name: text("Your account"), exact: true })
      .click();
    await expect(page).toHaveURL(/\/account$/);
    const name = page.getByLabel(text("Full name"), { exact: true });
    const original = await name.inputValue();
    for (const value of [`Premium seeker ${language}`, original]) {
      await name.fill(value);
      const response = page.waitForResponse(
        (response) =>
          response.url().endsWith("/account/profile") &&
          response.request().method() === "PATCH",
      );
      await page
        .getByRole("button", { name: text("Save profile"), exact: true })
        .click();
      expect((await response).status()).toBe(200);
      await page.waitForLoadState("networkidle");
      await page.reload();
      await expect(name).toHaveValue(value);
    }
    await expect(
      page.getByLabel(text("Business name"), { exact: true }),
    ).toHaveCount(0);
  });
}
