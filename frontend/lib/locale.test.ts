import { describe, expect, it } from "vitest";
import en from "@/public/locales/en/ui.json";
import fr from "@/public/locales/fr/ui.json";
import { createLanguageInstance } from "./i18n";
import { getStoredLanguage, isLanguage, setStoredLanguage } from "./locale";
import { translateUi } from "./ui-text";
import { formatDate, formatPrice, formatRelativeTime } from "./formatters";

describe("application locales", () => {
  it("persists a supported language and prioritizes the server-readable cookie", () => {
    setStoredLanguage("fr");
    expect(document.cookie).toContain("lumavok-language=fr");
    expect(localStorage.getItem("preferred-language")).toBe("fr");
    localStorage.setItem("preferred-language", "en");
    expect(getStoredLanguage()).toBe("fr");
    expect(isLanguage("constructor")).toBe(false);
    expect(isLanguage("fr-FR")).toBe(false);
  });
  it("isolates concurrently rendered language instances", async () => {
    const french = createLanguageInstance("fr");
    const english = createLanguageInstance("en");
    await french.changeLanguage("en");
    await english.changeLanguage("fr");
    expect(french.language).toBe("en");
    expect(english.language).toBe("fr");
  });
  it("keeps catalogues and interpolation parameters in parity", () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(fr[key].trim(), key).not.toBe("");
      expect(
        [...new Set(fr[key].match(/\{\{\w+\}\}/g) ?? [])].sort(),
        key,
      ).toEqual([...new Set(en[key].match(/\{\{\w+\}\}/g) ?? [])].sort());
    }
  });
  it("translates validation and actions while preserving authored values", () => {
    expect(translateUi("Enter a valid email address.", "fr")).toBe(
      "Saisissez une adresse e-mail valide.",
    );
    expect(translateUi("Approve", "fr")).toBe("Approuver");
    expect(translateUi("A custom property in Accra", "fr")).toBe(
      "A custom property in Accra",
    );
    expect(translateUi("Photo {{count}}", "fr", { count: 2 })).toBe("Photo 2");
    expect(translateUi("  Approve ", "fr")).toBe("  Approuver ");
    expect(translateUi("2 pending viewing requests", "fr")).toBe(
      "2 demandes de visite en attente",
    );
    expect(translateUi("constructor", "fr")).toBe("constructor");
    expect(translateUi("Saisissez au moins 5 caractères.", "en")).toBe(
      "Too small: expected string to have >=5 characters",
    );
  });
  it("formats dates, prices and relative times for the selected locale", () => {
    expect(formatDate("2026-07-23T12:00:00Z", "fr")).toContain("juil.");
    expect(formatDate("2026-07-23T12:00:00Z", "en")).toContain("Jul");
    expect(formatPrice(1200, "EUR", "fr")).toContain("€");
    expect(formatRelativeTime(0, 3600000, "fr")).toContain("heure");
  });
});
