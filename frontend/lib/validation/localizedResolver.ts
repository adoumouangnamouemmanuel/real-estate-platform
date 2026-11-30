import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver } from "react-hook-form";
import { z } from "zod";
import { translateUi } from "@/lib/ui-text";
import { getStoredLanguage } from "@/lib/locale";

/** Resolve the language at submission time, without changing Zod's global configuration. */
export function localizedResolver<T extends FieldValues>(
  schema: z.ZodType<T, T>,
): Resolver<T> {
  return async (values, context, options) => {
    const language = getStoredLanguage();
    const resolver = zodResolver(schema, {
      error: (issue) => {
        const result = z.locales.en().localeError(issue);
        return typeof result === "string"
          ? translateUi(result, language)
          : result;
      },
    }) as Resolver<T>;
    return resolver(values, context, options);
  };
}
