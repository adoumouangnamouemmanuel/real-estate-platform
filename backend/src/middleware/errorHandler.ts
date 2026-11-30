import type { Request, Response, NextFunction } from "express";
import { ApiError } from "../utils/errors.js";
import type { ApiError as ApiErrorType } from "../types/index.js";

import { requestLanguage, localizeError } from "../utils/locale.js";
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const language = requestLanguage(req);
  const message = (text: string) => localizeError(text, language);
  res.setHeader("Content-Language", language);
  res.vary("Accept-Language");
  if (err instanceof ApiError) {
    const body: ApiErrorType = {
      success: false,
      message: message(err.message),
    };
    if (err.code) body.code = err.code;
    if (err.errors)
      body.errors = err.errors.map((issue) => ({
        ...issue,
        message: message(issue.message),
      }));

    res.status(err.statusCode).json(body);
    return;
  }

  if (
    err.name === "MulterError" ||
    err instanceof SyntaxError ||
    ("status" in err && [400, 413].includes(Number(err.status)))
  ) {
    res
      .status(
        err.name === "MulterError" &&
          "code" in err &&
          err.code === "LIMIT_FILE_SIZE"
          ? 413
          : 400,
      )
      .json({
        success: false,
        message: message("Invalid request or upload"),
        code: "VALIDATION_ERROR",
      });
    return;
  }
  if (err.name === "PrismaClientKnownRequestError") {
    const prismaErr = err as unknown as {
      code: string;
      meta?: { target?: string[] };
    };

    if (prismaErr.code === "P2002") {
      const field = prismaErr.meta?.target?.[0] ?? "value";
      res.status(409).json({
        success: false,
        message: message(`A record with this ${field} already exists.`),
        code: "CONFLICT",
      });
      return;
    }

    if (prismaErr.code === "P2025") {
      res.status(404).json({
        success: false,
        message: message("Resource not found."),
        code: "NOT_FOUND",
      });
      return;
    }
  }

  console.error(
    JSON.stringify({
      event: "request_failed",
      requestId: res.getHeader("X-Request-Id"),
      name: err.name,
    }),
  );
  res.status(500).json({
    success: false,
    message: message("An internal server error occurred."),
    code: "INTERNAL_ERROR",
  });
}
