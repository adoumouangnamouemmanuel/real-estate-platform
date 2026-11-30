import type { RequestHandler } from "express";
import { z } from "zod";
import { ApiError } from "../utils/errors.js";
import { requestLanguage } from "../utils/locale.js";
export function validate(
  schema: z.ZodType,
  source: "body" | "query" = "body",
): RequestHandler {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source], {
      error: z.locales[requestLanguage(req)]().localeError,
    });
    if (!parsed.success)
      return next(
        new ApiError(
          400,
          "Validation failed",
          "VALIDATION_ERROR",
          parsed.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        ),
      );
    if (source === "body") req.body = parsed.data;
    else res.locals.query = parsed.data;
    next();
  };
}
