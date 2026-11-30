import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validation.js";
import type { AuthenticatedRequest } from "../../types/index.js";
import { sendSuccess } from "../../utils/response.js";
import { accountProfilePatch } from "./account.schema.js";
import { getAccountProfile, updateAccountProfile } from "./account.service.js";
import { z } from "zod";
import { imageUpload } from "../uploads/upload.middleware.js";
import { setAccountImage } from "./account.media.service.js";
import { BadRequestError } from "../../utils/errors.js";

function imageKind(value: unknown) {
  const parsed = z.enum(["avatar", "logo"]).safeParse(value);
  if (!parsed.success) throw new BadRequestError("Invalid request or upload");
  return parsed.data;
}

const router = Router();
router.use(authenticate);
router.post(
  "/images/:kind",
  rateLimit("account-images", 15),
  imageUpload,
  async (req, res, next) => {
    try {
      if (Object.keys(req.body ?? {}).length)
        throw new BadRequestError("Invalid request or upload");
      sendSuccess(
        res,
        await setAccountImage(
          (req as AuthenticatedRequest).user.userId,
          imageKind(req.params.kind),
          req.file,
        ),
        201,
      );
    } catch (error) {
      next(error);
    }
  },
);
router.delete(
  "/images/:kind",
  rateLimit("account-images", 15),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await setAccountImage(
          (req as AuthenticatedRequest).user.userId,
          imageKind(req.params.kind),
          undefined,
          true,
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);
router.get("/profile", async (req, res, next) => {
  try {
    sendSuccess(
      res,
      await getAccountProfile((req as AuthenticatedRequest).user.userId),
    );
  } catch (error) {
    next(error);
  }
});
router.patch(
  "/profile",
  rateLimit("account-profile", 30),
  validate(accountProfilePatch),
  async (req, res, next) => {
    try {
      sendSuccess(
        res,
        await updateAccountProfile(
          (req as AuthenticatedRequest).user.userId,
          accountProfilePatch.parse(req.body),
        ),
      );
    } catch (error) {
      next(error);
    }
  },
);
export default router;
