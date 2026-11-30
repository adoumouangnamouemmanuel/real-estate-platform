import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validation.js";
import { categorySchema } from "../listings/listing.schema.js";
import * as controller from "./property.controller.js";
const router = Router();
router.get(
  "/",
  validate(
    z
      .object({
        q: z.string().max(200).optional(),
        category: categorySchema.optional(),
        listingType: z.enum(["SALE", "RENT"]).optional(),
        city: z.string().max(100).optional(),
        minPrice: z.coerce.number().nonnegative().optional(),
        maxPrice: z.coerce.number().nonnegative().optional(),
        minBedrooms: z.coerce.number().int().min(0).max(100).optional(),
        sort: z.enum(["newest", "price_asc", "price_desc"]).optional(),
        page: z.coerce.number().int().min(1).optional(),
        pageSize: z.coerce.number().int().min(1).max(100).optional(),
      })
      .refine(
        (v) =>
          v.minPrice === undefined ||
          v.maxPrice === undefined ||
          v.minPrice <= v.maxPrice,
        "Invalid price range",
      ),
    "query",
  ),
  controller.getProperties,
);
router.get(
  "/:id/related",
  validate(
    z.object({ limit: z.coerce.number().int().min(1).max(20).optional() }),
    "query",
  ),
  controller.getRelatedProperties,
);
router.get("/:slug", controller.getPropertyBySlug);
export default router;
