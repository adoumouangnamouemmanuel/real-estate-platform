import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import enCommon from "../public/locales/en/common.json";
import frCommon from "../public/locales/fr/common.json";
import { DEFAULT_LANGUAGE, type Language } from "./locale";
export {
  getStoredLanguage,
  setStoredLanguage,
  LANGUAGE_STORAGE_KEY,
  type Language,
} from "./locale";
export const SUPPORTED_LANGUAGES = {
  fr: { label: "Français", short: "FR" },
  en: { label: "English", short: "EN" },
} as const;
const options = {
  resources: { fr: { common: frCommon }, en: { common: enCommon } },
  fallbackLng: DEFAULT_LANGUAGE,
  ns: ["common"],
  defaultNS: "common",
  initAsync: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
};
/** Each rendered application gets its own instance; request locale never mutates global state. */
export function createLanguageInstance(language: Language) {
  const instance = createInstance();
  void instance.init({ ...options, lng: language });
  return instance;
}
// Fallback for isolated components and tests rendered without application providers.
const i18n = createInstance();
void i18n.use(initReactI18next).init({ ...options, lng: DEFAULT_LANGUAGE });
export default i18n;
