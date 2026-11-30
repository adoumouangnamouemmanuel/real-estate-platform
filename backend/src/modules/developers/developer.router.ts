import { z } from "zod";
import { validate } from "../../middleware/validation.js";
import { Router } from "express";
import * as developerController from "./developer.controller.js";

const router = Router();
router.get(
  "/",
  validate(
    z.object({
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
      q: z.string().max(200).optional(),
      city: z.string().max(100).optional(),
      sort: z.enum(["rating_desc", "name_asc", "listings_desc"]).optional(),
    }),
    "query",
  ),
  developerController.getDevelopers,
);
router.get("/locations", developerController.getDeveloperCities);
router.get("/:slug", developerController.getDeveloperBySlug);
router.get("/:id/listings", developerController.getDeveloperListings);

export default router;
