import { getEnv } from "../config/env.js";
import type { RequestHandler } from "express";
import { prisma } from "../config/prisma.js";
import { tokenHash } from "../utils/auth.js";
import { ApiError } from "../utils/errors.js";
import { clientAddress } from "./clientAddress.js";
export function rateLimit(
  scope: string,
  maximum: number,
  windowMs = 600000,
): RequestHandler {
  return async (req, res, next) => {
    try {
      const now = Date.now();
      const bucket = Math.floor(now / windowMs);
      const identity =
        scope.endsWith(":account") && typeof req.body?.email === "string"
          ? req.body.email.toLowerCase()
          : clientAddress(req);
      const key = tokenHash(`${scope}:${identity}:${bucket}`);
      const entry = await prisma.rateLimit.upsert({
        where: { key },
        create: { key, expiresAt: new Date((bucket + 1) * windowMs) },
        update: { count: { increment: 1 } },
      });
      if (entry.count > maximum * getEnv().TEST_RATE_LIMIT_FACTOR) {
        res.setHeader(
          "Retry-After",
          Math.ceil(((bucket + 1) * windowMs - now) / 1000),
        );
        return next(
          new ApiError(
            429,
            "Too many requests. Please try again later.",
            "RATE_LIMITED",
          ),
        );
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
