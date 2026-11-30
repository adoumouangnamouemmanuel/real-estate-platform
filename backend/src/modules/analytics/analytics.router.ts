import { z } from "zod";
import { validate } from "../../middleware/validation.js";
import { Router } from "express";
import type { RequestHandler } from "express";
import * as analyticsController from "./analytics.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = Router();
const authenticateHandler = authenticate as unknown as RequestHandler;
const developerOnly = authorize(
  "PROPERTY_DEVELOPER",
) as unknown as RequestHandler;

router.get(
  "/",
  validate(
    z.object({ period: z.enum(["7d", "30d", "90d"]).optional() }),
    "query",
  ),
  authenticateHandler,
  developerOnly,
  analyticsController.getSnapshot,
);

export default router;
