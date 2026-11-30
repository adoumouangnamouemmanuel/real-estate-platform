import { validate } from "../../middleware/validation.js";
import { Router } from "express";
import { z } from "zod";
import type { RequestHandler } from "express";
import * as listingController from "./listing.controller.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { listingPatchSchema } from "./listing.schema.js";

const router = Router();
const authenticateHandler = authenticate as unknown as RequestHandler;
const developerOnly = authorize(
  "PROPERTY_DEVELOPER",
) as unknown as RequestHandler;

const bulkStatusSchema = z.object({
  ids: z.array(z.string().min(1).max(100)).min(1).max(100),
  status: z.enum(["ACTIVE", "RESERVED", "SOLD", "SUSPENDED"]),
});
const bulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1).max(100)).min(1).max(100),
});
const statusUpdateSchema = z.object({
  status: z.enum(["ACTIVE", "RESERVED", "SOLD", "SUSPENDED"]),
});

router.get(
  "/counts",
  authenticateHandler,
  developerOnly,
  listingController.getStatusCounts,
);
router.patch(
  "/bulk-status",
  authenticateHandler,
  developerOnly,
  validate(bulkStatusSchema),
  listingController.bulkUpdateStatus,
);
router.post(
  "/bulk-delete",
  authenticateHandler,
  developerOnly,
  validate(bulkDeleteSchema),
  listingController.bulkDelete,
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
      category: z
        .enum([
          "apartment",
          "house",
          "land",
          "commercial",
          "office",
          "APARTMENT",
          "HOUSE",
          "LAND",
          "COMMERCIAL",
          "OFFICE",
        ])
        .optional(),
      listingType: z.enum(["SALE", "RENT"]).optional(),
      status: z
        .enum(["DRAFT", "ACTIVE", "RESERVED", "SOLD", "SUSPENDED"])
        .optional(),
      sort: z
        .enum(["updated_desc", "price_asc", "price_desc", "title_asc"])
        .optional(),
    }),
    "query",
  ),
  validate(
    z.object({
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
      q: z.string().max(200).optional(),
      category: z
        .enum([
          "apartment",
          "house",
          "land",
          "commercial",
          "office",
          "APARTMENT",
          "HOUSE",
          "LAND",
          "COMMERCIAL",
          "OFFICE",
        ])
        .optional(),
      listingType: z.enum(["SALE", "RENT"]).optional(),
      status: z
        .enum(["DRAFT", "ACTIVE", "RESERVED", "SOLD", "SUSPENDED"])
        .optional(),
      sort: z
        .enum(["updated_desc", "price_asc", "price_desc", "title_asc"])
        .optional(),
    }),
    "query",
  ),
  listingController.getListings,
);
router.get(
  "/:id",
  authenticateHandler,
  developerOnly,
  listingController.getListingForEdit,
);
router.post(
  "/",
  authenticateHandler,
  developerOnly,
  validate(listingPatchSchema),
  listingController.createListing,
);
router.patch(
  "/:id",
  authenticateHandler,
  developerOnly,
  validate(listingPatchSchema),
  listingController.updateListing,
);
router.patch(
  "/:id/status",
  authenticateHandler,
  developerOnly,
  validate(statusUpdateSchema),
  listingController.updateListingStatus,
);
router.delete(
  "/:id",
  authenticateHandler,
  developerOnly,
  listingController.deleteListing,
);

export default router;
