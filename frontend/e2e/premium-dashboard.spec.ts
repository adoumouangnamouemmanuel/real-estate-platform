import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { z } from "zod";
import frUi from "../public/locales/fr/ui.json";
import { test, expect, login } from "./fixtures";

const french: Record<string, string> = frUi;

for (const language of ["en", "fr"] as const) {
  test(`premium provider workflows remain usable in ${language}`, async ({
    page,
    request,
  }, testInfo) => {
    test.setTimeout(150000);
    const text = (key: string) =>
      language === "fr" ? (french[key] ?? key) : key;
    const mobile = testInfo.project.name.startsWith("mobile");
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const sessionResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith("/auth/login") &&
        response.request().method() === "POST",
    );
    await login(page);
    const session = z
      .object({ data: z.object({ accessToken: z.string() }) })
      .parse(await (await sessionResponse).json()).data;
    if (language === "fr") {
      await page
        .locator("header")
        .getByRole("button", { name: "English", exact: true })
        .click();
      await page.getByRole("menuitem", { name: /FR Français/ }).click();
    }
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    async function fits() {
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        )
        .toBe(true);
    }
    async function navigate(path: string) {
      await page.waitForLoadState("networkidle");
      const link = page.locator(`a[href="${path}"]:visible`).first();
      if (await link.count()) await link.click();
      else {
        await page
          .getByRole("navigation", { name: text("Dashboard"), exact: true })
          .getByRole("button", { name: new RegExp(`^${text("More")}`) })
          .click();
        await page.getByRole("dialog").locator(`a[href="${path}"]`).click();
      }
      await expect(page).toHaveURL((url) => url.pathname === path);
      await page.waitForLoadState("networkidle");
    }
    async function capture(name: string) {
      await fits();
      await page.screenshot({
        path: testInfo.outputPath(`${language}-${name}.png`),
        fullPage: false,
      });
    }
    async function accessible() {
      await page.evaluate(async () => {
        await Promise.all(
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.effect?.getTiming().iterations !== Infinity,
            )
            .map((animation) => animation.finished.catch(() => {})),
        );
      });
      const dialog = page.getByRole("dialog");
      if (await dialog.count()) await expect(dialog).toHaveCSS("opacity", "1");
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(result.violations).toEqual([]);
    }
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await capture("overview");
    await navigate("/listings");
    await expect(
      page.getByRole("checkbox", {
        name: text("Select all listings on this page"),
      }),
    ).toBeVisible();
    const selection = page.getByRole("checkbox").nth(1);
    await selection.check();
    if (!mobile) {
      await page
        .getByRole("button", { name: text("Table view"), exact: true })
        .click();
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("checkbox").nth(1)).toBeChecked();
      await page
        .getByRole("button", { name: text("Photo grid"), exact: true })
        .click();
    }
    await expect(page.getByRole("checkbox").nth(1)).toBeChecked();
    await page.getByRole("checkbox").nth(1).uncheck();
    if (mobile) {
      await expect(
        page.getByLabel(text("Category"), { exact: true }),
      ).not.toBeVisible();
      await page
        .getByRole("button", { name: text("Filters"), exact: true })
        .click();
      await expect(
        page.getByLabel(text("Category"), { exact: true }),
      ).toBeVisible();
      await page
        .getByRole("button", { name: text("Filters"), exact: true })
        .click();
      await expect(
        page.getByLabel(text("Category"), { exact: true }),
      ).not.toBeVisible();
    }
    await accessible();
    await capture("listings");

    await navigate("/listings/new");
    const sections = page.getByRole("navigation", {
      name: text("Listing sections"),
    });
    await sections
      .getByRole("link", { name: text("Photos"), exact: true })
      .click();
    await expect(page.locator("#listing-section-5")).toBeInViewport();
    await sections
      .getByRole("link", { name: text("Basics"), exact: true })
      .click();
    await expect(
      page.getByLabel(text("Title"), { exact: true }),
    ).toBeInViewport();
    const draftTitle = `Premium dashboard ${language} ${randomUUID().slice(0, 8)}`;
    await page.getByLabel(text("Title"), { exact: true }).fill(draftTitle);
    await expect(page).toHaveURL(/\/listings\/[^/]+\/edit/);
    await expect(page.getByText(text("Saved"), { exact: true })).toBeVisible();
    await accessible();
    await capture("editor");
    await page.waitForLoadState("networkidle");
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(page.getByLabel(text("Title"), { exact: true })).toHaveValue(
      draftTitle,
    );

    const base = "http://localhost:4000/api/v1";
    const portfolioResponse = await request.get(
      base + "/developers/me/listings?pageSize=100",
      { headers: { Authorization: `Bearer ${session.accessToken}` } },
    );
    expect(portfolioResponse.status()).toBe(200);
    const own = z
      .object({
        data: z.object({
          items: z.array(z.object({ id: z.string(), status: z.string() })),
        }),
      })
      .parse(await portfolioResponse.json())
      .data.items.find((item) => item.status === "ACTIVE");
    if (!own)
      throw new Error(
        "Expected an active listing owned by the fixture provider",
      );
    const guest = `Premium guest ${randomUUID().slice(0, 8)}`;
    const viewing = await request.post(base + "/viewings", {
      headers: { "Idempotency-Key": randomUUID() },
      data: {
        propertyId: own.id,
        clientName: guest,
        clientEmail: `${randomUUID()}@example.test`,
        scheduledFor: new Date(Date.now() + 86400000).toISOString(),
        consent: true,
      },
    });
    expect(viewing.status()).toBe(202);
    await navigate("/appointments");
    await page.getByLabel(text("Search"), { exact: true }).fill(guest);
    const filteredAppointments = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname.endsWith("/developers/me/appointments") &&
        url.searchParams.get("q") === guest &&
        response.status() === 200
      );
    });
    await page
      .getByRole("button", { name: text("Apply"), exact: true })
      .click();
    await filteredAppointments;
    await expect(
      page
        .locator(mobile ? ".workspace-appointment-card" : "main tbody tr")
        .filter({ has: page.getByRole("checkbox") }),
    ).toHaveCount(1);
    await expect(page.getByText(guest, { exact: true })).toBeVisible();
    async function openDetails() {
      if (mobile)
        await page
          .getByRole("listitem")
          .filter({ hasText: guest })
          .getByRole("button", { name: text("View details"), exact: true })
          .click();
      else {
        await page
          .getByRole("button", {
            name: text("Actions for {{value0}}").replace("{{value0}}", guest),
            exact: true,
          })
          .click();
        await page
          .getByRole("menuitem", { name: text("View details"), exact: true })
          .click();
      }
    }
    await openDetails();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: text("Confirm"), exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page
        .getByRole(mobile ? "listitem" : "row")
        .filter({ hasText: guest })
        .getByText(text("Confirmed"), { exact: true }),
    ).toBeVisible();
    await openDetails();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: text("Reschedule"), exact: true })
      .click();
    await page
      .getByLabel(text("New date & time"), { exact: true })
      .fill(new Date(Date.now() + 172800000).toISOString().slice(0, 16));
    await accessible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: text("Confirm reschedule"), exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page
        .getByRole(mobile ? "listitem" : "row")
        .filter({ hasText: guest })
        .getByText(text("Rescheduled"), { exact: true }),
    ).toBeVisible();
    await capture("appointments");
    await accessible();

    await navigate("/analytics");
    await page.getByLabel(text("Period"), { exact: true }).selectOption("90d");
    await expect(page).toHaveURL(/period=90d/);
    await expect(
      page.getByRole("heading", {
        name: text("Appointment Funnel"),
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: text("View as table"), exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: text("View as chart"), exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: text("View as chart"), exact: true })
      .click();
    await accessible();
    await capture("analytics");
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "150%";
    });
    await capture("analytics-large-text");
    await page
      .locator("header")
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
    await accessible();
    if (mobile) await page.setViewportSize({ width: 320, height: 844 });
    await capture("analytics-dark-large-text");
    if (!mobile) {
      await page.evaluate(() => window.scrollTo(0, 300));
      await expect
        .poll(() =>
          page.evaluate(() => {
            const header = document.querySelector(".workspace-topbar");
            const navigation = document.querySelector(
              ".workspace-sidebar > nav",
            );
            return (
              !!header &&
              !!navigation &&
              navigation.getBoundingClientRect().top >=
                header.getBoundingClientRect().bottom - 1
            );
          }),
        )
        .toBe(true);
    }
    await expect(page.locator('main [role="alert"]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
