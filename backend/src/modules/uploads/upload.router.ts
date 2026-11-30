import { Router } from "express";
import multer from "multer";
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

// Configure multer to use memory storage (buffer in memory, then save to disk)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 1,
    parts: 3,
    fieldSize: 64,
    fieldNameSize: 32,
    fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new BadRequestError("Only JPEG, PNG, and WebP images are allowed"));
    }
  },
});

// POST /uploads/file — upload a single file
router.post(
  "/file",
  authenticateHandler,
  developerOnly,
  rateLimit("uploads", 30),
  upload.single("file"),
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
