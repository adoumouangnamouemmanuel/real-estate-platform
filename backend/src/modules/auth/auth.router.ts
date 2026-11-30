import { validate } from "../../middleware/validation.js";
import { Router } from "express";
import { z } from "zod";
import type { RequestHandler } from "express";
import * as authController from "./auth.controller.js";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./auth.schema.js";

const router = Router();
router.use(rateLimit("auth", 60));

const authenticateHandler = authenticate as unknown as RequestHandler;

router.post(
  "/login",
  rateLimit("login:account", 15),
  validate(loginSchema),
  authController.login,
);
router.post("/register", validate(registerSchema), authController.register);
router.post("/refresh", authController.refresh);
router.post("/logout", authenticateHandler, authController.logout);
router.post(
  "/forgot-password",
  rateLimit("recovery:account", 5),
  validate(forgotPasswordSchema),
  authController.forgotPassword,
);
router.post(
  "/reset-password",
  validate(resetPasswordSchema),
  authController.resetPassword,
);
router.get("/reset-password/:token", authController.validateResetToken);

export default router;
