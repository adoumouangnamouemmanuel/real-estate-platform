"use client";
import { useContext } from "react";
import { I18nContext, useTranslation } from "react-i18next";
import { translateUi, type TranslationValues } from "@/lib/ui-text";
import { getStoredLanguage, intlLocale, type Language } from "@/lib/locale";

export function useUi() {
  const { i18n } = useTranslation("common");
  const context = useContext(I18nContext);
  const language = context
    ? i18n.resolvedLanguage === "en" || i18n.language === "en"
      ? "en"
      : "fr"
    : getStoredLanguage();
  const settings: { language: Language; locale: string } = {
    language,
    locale: intlLocale(language),
  };
  return Object.assign(
    (text: string, values: TranslationValues = {}) =>
      translateUi(text, language, values),
    settings,
  );
}
/** A text-only boundary also translates copy emitted by Server Components. */
export function UiText({
  text,
  values,
}: {
  text: string;
  values?: TranslationValues;
}) {
  const ui = useUi();
  return ui(text, values);
}

export function UiNumber({
  value,
  decimals = 0,
}: {
  value: number;
  decimals?: number;
}) {
  const ui = useUi();
  return new Intl.NumberFormat(ui.locale, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}
