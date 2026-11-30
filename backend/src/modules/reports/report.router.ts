import { publicWhere } from "../properties/property.service.js";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { validate } from "../../middleware/validation.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { sendSuccess } from "../../utils/response.js";
import { NotFoundError } from "../../utils/errors.js";
const router = Router();
router.post(
  "/",
  rateLimit("reports", 5),
  validate(
    z
      .object({
        targetType: z.enum(["PROPERTY", "PROPERTY_DEVELOPER"]),
        targetId: z.string().min(1).max(100),
        reason: z.string().trim().min(5).max(100),
        description: z.string().trim().max(2000).optional(),
      })
      .strict(),
  ),
  async (req, res, next) => {
    try {
      const { targetType, targetId, reason, description } = req.body;
      const exists =
        targetType === "PROPERTY"
          ? await prisma.property.findFirst({
              where: { id: targetId, ...publicWhere },
            })
          : await prisma.propertyDeveloper.findFirst({
              where: { id: targetId, deletedAt: null },
            });
      if (!exists) throw new NotFoundError();
      await prisma.report.create({
        data: { targetType, targetId, reason, description },
      });
      sendSuccess(res, { received: true }, 202);
    } catch (e) {
      next(e);
    }
  },
);
export default router;
