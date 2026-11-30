import { validate } from "../../middleware/validation.js";
import { Router } from "express";
import { z } from "zod";
import type { RequestHandler } from "express";
import * as appointmentController from "./appointment.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";

const router = Router();
const authenticateHandler = authenticate as unknown as RequestHandler;
const developerOnly = authorize(
  "PROPERTY_DEVELOPER",
) as unknown as RequestHandler;

router.get(
  "/counts",
  authenticateHandler,
  developerOnly,
  appointmentController.getStatusCounts,
);
router.patch(
  "/bulk-status",
  authenticateHandler,
  developerOnly,
  validate(
    z.object({
      ids: z.array(z.string().min(1).max(100)).min(1).max(100),
      status: z.enum(["CONFIRMED", "CANCELLED"]),
    }),
  ),
  appointmentController.bulkUpdateStatus,
);
router.get(
  "/",
  authenticateHandler,
  developerOnly,
  validate(
    z.object({
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
      q: z.string().max(200).optional(),
      status: z
        .enum([
          "REQUESTED",
          "CONFIRMED",
          "RESCHEDULED",
          "COMPLETED",
          "CANCELLED",
          "NO_SHOW",
        ])
        .optional(),
      timeframe: z.enum(["today", "upcoming", "overdue"]).optional(),
      sort: z.enum(["date_asc", "date_desc"]).optional(),
    }),
    "query",
  ),
  validate(
    z.object({
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
      q: z.string().max(200).optional(),
      status: z
        .enum([
          "REQUESTED",
          "CONFIRMED",
          "RESCHEDULED",
          "COMPLETED",
          "CANCELLED",
          "NO_SHOW",
        ])
        .optional(),
      timeframe: z.enum(["today", "upcoming", "overdue"]).optional(),
      sort: z.enum(["date_asc", "date_desc"]).optional(),
    }),
    "query",
  ),
  appointmentController.getAppointments,
);
router.get(
  "/:id",
  authenticateHandler,
  developerOnly,
  appointmentController.getAppointment,
);
router.patch(
  "/:id/status",
  authenticateHandler,
  developerOnly,
  validate(
    z.object({
      status: z.enum(["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"]),
    }),
  ),
  appointmentController.updateStatus,
);
router.patch(
  "/:id/reschedule",
  authenticateHandler,
  developerOnly,
  validate(z.object({ scheduledFor: z.string().datetime({ offset: true }) })),
  appointmentController.reschedule,
);

export default router;
