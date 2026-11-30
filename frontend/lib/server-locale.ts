import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LANGUAGE, isLanguage, LANGUAGE_COOKIE } from "./locale";
import { translateUi, type TranslationValues } from "./ui-text";

export async function getServerLanguage() {
  const language = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isLanguage(language) ? language : DEFAULT_LANGUAGE;
}
export async function getServerUi() {
  const language = await getServerLanguage();
  return (text: string, values?: TranslationValues) =>
    translateUi(text, language, values);
}
