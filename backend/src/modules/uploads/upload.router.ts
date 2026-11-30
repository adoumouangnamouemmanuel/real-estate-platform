import { Router } from "express";
import { imageUpload } from "./upload.middleware.js";
import type { RequestHandler } from "express";
import * as uploadController from "./upload.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { BadRequestError } from "../../utils/errors.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import { getEnv } from "../../config/env.js";

const router = Router();
const authenticateHandler = authenticate as unknown as RequestHandler;
const developerOnly = authorize(
  "PROPERTY_DEVELOPER",
) as unknown as RequestHandler;

// POST /uploads/file — upload a single file
router.post(
  "/file",
  authenticateHandler,
  developerOnly,
  rateLimit("uploads", 30),
  imageUpload,
  uploadController.uploadFile,
);

// DELETE /uploads/:publicId — delete an uploaded file
router.delete(
  "/:publicId",
  authenticateHandler,
  developerOnly,
  uploadController.deleteUpload,
);

export default router;
