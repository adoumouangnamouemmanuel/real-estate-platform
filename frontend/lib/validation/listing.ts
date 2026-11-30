import { z } from "zod";
import { propertyDetailsSchema } from "./property-details";

import { PROPERTY_CATEGORIES } from "@/constants/categories";

const CATEGORY_VALUES = PROPERTY_CATEGORIES.map((c) => c.value) as [
  string,
  ...string[],
];

const mediaSchema = z.object({
  url: z.string(),
  publicId: z.string(),
  order: z.number(),
});

/**
 * One schema, one set of field definitions — not two independently maintained
 * "draft" and "publish" schemas that could drift apart. Every field is lenient
 * here (a draft can be nearly empty); `publishListingSchema` below layers the
 * stricter "ready to go live" requirements on top via `.extend()`, so the
 * publish profile is always a superset of this base, never a parallel copy.
 */
export const listingSchema = z.object({
  countryCode: z.enum(["BF", "GH", "CM"]).optional().or(z.literal("")),
  details: propertyDetailsSchema.optional(),
  currency: z.enum(["GHS", "XOF", "XAF"]).optional().or(z.literal("")),
  rentPeriod: z
    .enum(["DAY", "WEEK", "MONTH", "YEAR"])
    .optional()
    .or(z.literal("")),
  feesDescription: z.string().max(1000).optional(),
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(120, "Title is too long."),
  description: z
    .string()
    .trim()
    .max(10000, "Description is too long.")
    .optional()
    .or(z.literal("")),
  // The price field's `register` call uses `setValueAs` (not `valueAsNumber`)
  // to convert an empty input straight to `undefined` before it ever reaches
  // this schema — RHF's `valueAsNumber` would otherwise report an untouched
  // field as NaN, which z.number() rejects outright.
  price: z.number().positive("Price must be greater than 0.").optional(),
  // A native <select>'s unselected state submits "" (empty string), not
  // undefined — accept it as equivalent to "not chosen yet" for a draft.
  listingType: z.enum(["SALE", "RENT"]).optional().or(z.literal("")),
  category: z.enum(CATEGORY_VALUES).optional().or(z.literal("")),
  city: z.string().trim().optional().or(z.literal("")),
  // Additive alongside `region` — see constants/locations.ts's doc comment on
  // why `district` isn't a rename of `region`.
  district: z.string().trim().optional().or(z.literal("")),
  region: z.string().trim().optional().or(z.literal("")),
  address: z.string().trim().optional().or(z.literal("")),
  amenities: z.array(z.string()).optional(),
  // All optional at both draft and publish — none of these are forced
  // "because they exist in the database" (see the reconciliation's Part 6).
  // The category-conditional land-size rule below is the one exception,
  // since a LAND listing's size is closer to a required identifying fact
  // than an optional nicety.
  bedrooms: z.number().int().nonnegative().nullable().optional(),
  bathrooms: z.number().int().nonnegative().nullable().optional(),
  carSpaces: z.number().int().nonnegative().nullable().optional(),
  yearBuilt: z
    .number()
    .int()
    .min(1800, "Enter a realistic year.")
    .max(new Date().getFullYear() + 1, "Enter a realistic year.")
    .nullable()
    .optional(),
  landSizeSqm: z.number().positive().nullable().optional(),
  buildingSizeSqm: z.number().positive().nullable().optional(),
  media: z.array(mediaSchema).optional(),
});

export type ListingFormValues = z.infer<typeof listingSchema>;

/**
 * The "ready to publish" profile: everything a live, publicly-visible listing
 * needs that a draft doesn't. Only invoked when the developer clicks Publish —
 * never on every autosave tick, since a draft is allowed to be incomplete.
 *
 * `.superRefine` (not `.extend`) for the one category-conditional
 * requirement — a LAND listing needs `landSizeSqm` before going live, the way
 * every other category needs its base fields, but zod's `.extend` can't
 * express "required only when category === X" on its own.
 */
export const publishListingSchema = listingSchema
  .extend({
    currency: z.enum(["GHS", "XOF", "XAF"], {
      error: "Choose a currency before publishing.",
    }),
    feesDescription: z
      .string()
      .trim()
      .min(1, "Disclose any fees or state that there are none."),
    description: z
      .string()
      .trim()
      .min(1, "Add a description before publishing."),
    price: z
      .number({ error: "Add a price before publishing." })
      .positive("Add a price before publishing."),
    listingType: z.enum(["SALE", "RENT"], {
      error: "Choose Sale or Rent before publishing.",
    }),
    category: z.enum(CATEGORY_VALUES, {
      error: "Choose a category before publishing.",
    }),
    city: z.string().trim().min(1, "Add a city before publishing."),
    // `region` is deliberately NOT required to publish. It has no column in the
    // backend model (docs/PRODUCT_BACKEND_RECONCILIATION.md §6 — MISSING /
    // AMBIGUOUS, and §18 Q4 on region-vs-district is still open), so requiring
    // it blocked publication on a value that couldn't be persisted. It's now
    // derived from the chosen city (see ListingLocationSection) rather than
    // typed, and city *is* required above — so a published listing still ends
    // up with a region for every city the editor offers, without the developer
    // being gated on a free-text field. Revisit once Q4 is answered.
    address: z.string().trim().min(1, "Add an address before publishing."),
    media: z
      .array(mediaSchema)
      .min(1, "Add at least one photo before publishing."),
  })
  .superRefine((values, ctx) => {
    if (
      values.details?.additional?.some(
        (item) => !item.label.trim() || !item.value.trim(),
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["details"],
        message:
          "Complete both fields in each extra detail, or remove the empty row.",
      });
    if (values.listingType === "RENT" && !values.rentPeriod)
      ctx.addIssue({
        code: "custom",
        path: ["rentPeriod"],
        message: "Choose a rental period before publishing.",
      });
    if (values.category === "land" && !values.landSizeSqm) {
      ctx.addIssue({
        code: "custom",
        path: ["landSizeSqm"],
        message: "Add the land size before publishing.",
      });
    }
  });

export interface PublishValidationIssue {
  /** The top-level ListingFormValues key this issue belongs to — lets the UI
   * scroll/focus the exact field, not just show the message. */
  field: keyof ListingFormValues;
  message: string;
}

export type PublishValidationResult =
  { success: true } | { success: false; errors: PublishValidationIssue[] };

/**
 * Runs the stricter publish profile and returns a flat, human-readable list of
 * (field, message) pairs — used to build the "here's what's missing" summary
 * the Publish button shows instead of scattering zod's raw issue objects
 * through the UI, and to let that summary jump straight to each field.
 */
export function validateForPublish(
  values: ListingFormValues,
): PublishValidationResult {
  const result = publishListingSchema.safeParse(values);
  if (result.success) return { success: true };

  return {
    success: false,
    errors: result.error.issues.map((issue) => ({
      field: issue.path[0] as keyof ListingFormValues,
      message: issue.message,
    })),
  };
}
