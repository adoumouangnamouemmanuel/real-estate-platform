import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validation.js";
import type { AuthenticatedRequest } from "../../types/index.js";
import { sendSuccess } from "../../utils/response.js";
import { accountProfilePatch } from "./account.schema.js";
import { getAccountProfile, updateAccountProfile } from "./account.service.js";

const router = Router();
router.use(authenticate);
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
