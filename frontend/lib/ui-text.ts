import en from "@/public/locales/en/ui.json";
import fr from "@/public/locales/fr/ui.json";
import { intlLocale, type Language } from "./locale";

export type TranslationValues = Record<string, string | number>;
const english: Record<string, string> = en;
const french: Record<string, string> = fr;
const sourceByFrench = new Map(
  Object.entries(french).map(([key, value]) => [value, key]),
);
const escapePattern = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const templates = Object.keys(english)
  .filter((key) => key.includes("{{"))
  .flatMap((key) =>
    [key, french[key]].filter(Boolean).map((text) => {
      const names: string[] = [];
      let cursor = 0;
      let pattern = "^";
      for (const match of text.matchAll(/\{\{(\w+)\}\}/g)) {
        pattern +=
          escapePattern(text.slice(cursor, match.index)) + "([\\s\\S]+?)";
        names.push(match[1]);
        cursor = match.index! + match[0].length;
      }
      return {
        key,
        names,
        pattern: new RegExp(pattern + escapePattern(text.slice(cursor)) + "$"),
      };
    }),
  );

/** Interface copy only: names, descriptions and other authored content are not translated. */
export function translateUi(
  text: string,
  language: Language,
  values: TranslationValues = {},
): string {
  const [, leading, body, trailing] = text.match(/^(\s*)([\s\S]*?)(\s*)$/) ?? [
    "",
    "",
    text,
    "",
  ];
  let source = Object.hasOwn(english, body)
    ? body
    : (sourceByFrench.get(body) ?? body);
  if (!Object.hasOwn(english, source)) {
    for (const template of templates) {
      const match = template.pattern.exec(body);
      if (match) {
        source = template.key;
        values = {
          ...Object.fromEntries(
            template.names.map((name, index) => [name, match[index + 1]]),
          ),
          ...values,
        };
        break;
      }
    }
  }
  const dictionary = language === "fr" ? french : english;
  const result = Object.hasOwn(dictionary, source)
    ? dictionary[source]
    : source;
  return (
    leading +
    result.replace(/\{\{(\w+)\}\}/g, (match, key: string) =>
      values[key] === undefined
        ? match
        : typeof values[key] === "number"
          ? new Intl.NumberFormat(intlLocale(language)).format(values[key])
          : String(values[key]),
    ) +
    trailing
  );
}
