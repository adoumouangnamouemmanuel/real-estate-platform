import multer from "multer";
import { getEnv } from "../../config/env.js";
import { BadRequestError } from "../../utils/errors.js";

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fields: 1,
    parts: 3,
    fieldSize: 64,
    fieldNameSize: 32,
    fileSize: getEnv().MAX_UPLOAD_MB * 1024 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
      callback(null, true);
    else
      callback(
        new BadRequestError("Only JPEG, PNG, and WebP images are allowed"),
      );
  },
}).single("file");
