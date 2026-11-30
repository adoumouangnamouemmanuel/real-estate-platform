export type Language = "en" | "fr";
export const DEFAULT_LANGUAGE: Language = "fr";
export const LANGUAGE_STORAGE_KEY = "preferred-language";
export const LANGUAGE_COOKIE = "lumavok-language";

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "fr";
}
export function getStoredLanguage(
  fallback: Language = DEFAULT_LANGUAGE,
): Language {
  if (typeof document === "undefined") return fallback;
  const cookie = document.cookie
    .split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith(`${LANGUAGE_COOKIE}=`))
    ?.split("=")[1];
  if (isLanguage(cookie)) return cookie;
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isLanguage(stored)) return stored;
  } catch {
    /* The request cookie still works when browser storage is restricted. */
  }
  return fallback;
}
export function setStoredLanguage(language: Language): void {
  if (!isLanguage(language)) return;
  if (typeof document !== "undefined")
    document.cookie = `${LANGUAGE_COOKIE}=${language}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    /* Cookie persistence remains available. */
  }
}
export function intlLocale(language: Language): string {
  return language === "fr" ? "fr-FR" : "en-US";
}
