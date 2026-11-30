import { Router } from "express";
import { z } from "zod";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validation.js";
import { sendSuccess } from "../../utils/response.js";
import { BadRequestError } from "../../utils/errors.js";
import * as service from "../appointments/appointment.service.js";
import { getEnv } from "../../config/env.js";
import { ApiError } from "../../utils/errors.js";
const router = Router();
router.use(rateLimit("viewing", 20));
const date = z.string().datetime({ offset: true });
router.post(
  "/",
  (_req, _res, next) => {
    const env = getEnv();
    if (
      env.MAIL_ENABLED !== "true" ||
      !env.SMTP_HOST ||
      !env.MAIL_ENCRYPTION_KEY
    )
      return next(
        new ApiError(
          503,
          "Viewing requests are temporarily unavailable.",
          "DELIVERY_UNAVAILABLE",
        ),
      );
    next();
  },
  validate(
    z
      .object({
        propertyId: z.string().min(1).max(100),
        clientName: z.string().trim().min(1).max(100),
        clientEmail: z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
        scheduledFor: date,
        consent: z.literal(true),
      })
      .strict(),
  ),
  async (req, res, next) => {
    try {
      const key = req.header("Idempotency-Key");
      if (!key || !/^[a-zA-Z0-9-]{16,128}$/.test(key))
        throw new BadRequestError("Provide a unique Idempotency-Key.");
      sendSuccess(res, await service.requestViewing(req.body, key), 202);
    } catch (e) {
      next(e);
    }
  },
);
router.get("/manage/:token", async (req, res, next) => {
  try {
    res.setHeader("Cache-Control", "no-store");
    sendSuccess(res, await service.manageViewing(String(req.params.token)));
  } catch (e) {
    next(e);
  }
});
router.patch(
  "/manage/:token",
  validate(
    z.union([
      z.object({ status: z.literal("CANCELLED") }).strict(),
      z.object({ scheduledFor: date }).strict(),
    ]),
  ),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await service.manageViewing(
          String(req.params.token),
          req.body.status,
          req.body.scheduledFor,
        ),
      );
    } catch (e) {
      next(e);
    }
  },
);
export default router;
