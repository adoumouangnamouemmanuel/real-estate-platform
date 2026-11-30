import { test, expect } from "@playwright/test";
import { password } from "./fixtures";

for (const language of ["en", "fr"] as const) {
  const copy =
    language === "fr"
      ? {
          home: "Trouvez votre prochain logement sur les marchés africains.",
          email: "E-mail",
          password: "Mot de passe",
          signIn: "Se connecter",
          invalid: "Saisissez une adresse e-mail valide.",
          admin: "Administration",
          providers: "Prestataires",
          listings: "Annonces",
          inspect: "Examiner",
          inspection: "Examen de l’annonce",
          reason: "Motif de la décision",
          withdraw: "Retirer",
          confirm: "Confirmer la décision",
        }
      : {
          home: "Find your next home across African markets.",
          email: "Email",
          password: "Password",
          signIn: "Sign in",
          invalid: "Enter a valid email address.",
          admin: "Administration",
          providers: "Providers",
          listings: "Listings",
          inspect: "Inspect",
          inspection: "Listing inspection",
          reason: "Decision reason",
          withdraw: "Withdraw",
          confirm: "Confirm decision",
        };
  test.describe(language, () => {
    test.beforeEach(async ({ context }) => {
      await context.addCookies([
        {
          name: "lumavok-language",
          value: language,
          url: "http://localhost:3000",
        },
      ]);
    });
    test("server pages, client validation and navigation retain the selected language", async ({
      page,
      request,
    }) => {
      const html = await request.get("/", {
        headers: { Cookie: `lumavok-language=${language}` },
      });
      expect(await html.text()).toContain(`<html lang="${language}"`);
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        copy.home,
      );
      await page.goto("/login");
      await page.getByLabel(copy.email, { exact: true }).fill("invalid");
      await page
        .getByRole("button", { name: copy.signIn, exact: true })
        .click();
      await expect(page.getByText(copy.invalid, { exact: true })).toBeVisible();
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(
        page.getByLabel(copy.password, { exact: true }),
      ).toBeVisible();
    });
    test("switching languages preserves form values and updates existing validation", async ({
      page,
    }) => {
      await page.goto("/login");
      await page.getByLabel(copy.email, { exact: true }).fill("invalid");
      await page
        .getByRole("button", { name: copy.signIn, exact: true })
        .click();
      await expect(page.getByText(copy.invalid, { exact: true })).toBeVisible();
      await page
        .getByRole("button", {
          name: language === "fr" ? "Français" : "English",
          exact: true,
        })
        .click();
      await page
        .getByRole("menuitem", {
          name: language === "fr" ? /EN English/ : /FR Français/,
        })
        .click();
      const next = language === "fr" ? "en" : "fr";
      await expect(page.locator("html")).toHaveAttribute("lang", next);
      await expect(
        page.getByLabel(language === "fr" ? "Email" : "E-mail", {
          exact: true,
        }),
      ).toHaveValue("invalid");
      await expect(
        page.getByText(
          language === "fr"
            ? "Enter a valid email address."
            : "Saisissez une adresse e-mail valide.",
          { exact: true },
        ),
      ).toBeVisible();
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", next);
    });
    test("provider pages and listing validation use the selected language", async ({
      page,
    }) => {
      await page.goto("/login");
      await page.getByLabel(copy.email, { exact: true }).fill("a@example.test");
      await page.getByLabel(copy.password, { exact: true }).fill(password);
      await page
        .getByRole("button", { name: copy.signIn, exact: true })
        .click();
      await expect(page).toHaveURL(/\/dashboard$/);
      for (const [route, heading] of language === "fr"
        ? [
            ["/listings", "Mes biens"],
            ["/appointments", "Visites"],
            ["/analytics", "Statistiques"],
            ["/notifications", "Notifications"],
          ]
        : [
            ["/listings", "My Properties"],
            ["/appointments", "Appointments"],
            ["/analytics", "Analytics"],
            ["/notifications", "Notifications"],
          ]) {
        await page.goto(route);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          heading,
        );
        await expect(page.locator("html")).toHaveAttribute("lang", language);
      }
      await page.goto("/listings/new");
      await page
        .getByLabel(language === "fr" ? "Titre" : "Title", { exact: true })
        .fill("");
      await page
        .getByRole("button", {
          name: language === "fr" ? "Publier" : "Publish",
          exact: true,
        })
        .click();
      await expect(
        page.getByText(
          language === "fr"
            ? "Le titre est obligatoire."
            : "Title is required.",
          { exact: true },
        ),
      ).toBeVisible();
    });
    test("administrator can inspect private listings and submit an audited action", async ({
      page,
    }, testInfo) => {
      await page.goto("/login");
      await page
        .getByLabel(copy.email, { exact: true })
        .fill("admin@example.test");
      await page.getByLabel(copy.password, { exact: true }).fill(password);
      await page
        .getByRole("button", { name: copy.signIn, exact: true })
        .click();
      await expect(page).toHaveURL(/\/admin$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        copy.admin,
      );
      await expect(
        page.getByRole("button", {
          name:
            language === "fr"
              ? /Prestataires immobiliers/
              : /Property providers/,
        }),
      ).toBeVisible();
      await page.screenshot({
        path: testInfo.outputPath("admin-overview.png"),
        fullPage: true,
      });
      await page
        .getByRole("navigation")
        .getByRole("button", { name: copy.listings, exact: true })
        .click();
      const draft =
        language === "fr" ? "Repasser en brouillon" : "Return to draft";
      const row = page
        .getByRole("article")
        .filter({ has: page.getByRole("button", { name: draft, exact: true }) })
        .first();
      await row
        .getByRole("button", { name: copy.inspect, exact: true })
        .click();
      await expect(
        page.getByRole("dialog", { name: copy.inspection }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      // This action affects only the isolated browser fixture.
      await row.getByRole("button", { name: draft, exact: true }).click();
      await page
        .getByLabel(copy.reason)
        .fill("Bilingual browser moderation check");
      const response = page.waitForResponse(
        (r) =>
          r.request().method() === "PATCH" &&
          r.url().includes("/admin/listings/"),
      );
      await page
        .getByRole("button", { name: copy.confirm, exact: true })
        .click();
      expect((await response).status()).toBe(200);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await page
        .getByRole("navigation")
        .getByRole("button", { name: copy.providers, exact: true })
        .click();
      await expect(page.getByRole("article").first()).toBeVisible();
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: testInfo.outputPath("admin-mobile.png"),
        fullPage: true,
      });
    });
  });
}
