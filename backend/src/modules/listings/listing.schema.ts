import { z } from "zod";
import { Prisma } from "@prisma/client";
export const categorySchema = z
  .string()
  .transform((v) => v.toUpperCase())
  .pipe(z.enum(["APARTMENT", "HOUSE", "LAND", "COMMERCIAL", "OFFICE"]));
export const listingPatchSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(2000).optional(),
    price: z
      .number()
      .finite()
      .min(0)
      .max(9999999999999.99)
      .refine(
        (v) => new Prisma.Decimal(v).decimalPlaces() <= 2,
        "Use at most two decimal places",
      )
      .optional(),
    currency: z
      .union([
        z.enum(["GHS", "XOF", "XAF", "NGN", "KES", "ZAR", "USD", "EUR", "GBP"]),
        z.literal("").transform(() => null),
      ])
      .optional(),
    rentPeriod: z
      .union([
        z.enum(["DAY", "WEEK", "MONTH", "YEAR"]),
        z.literal("").transform(() => null),
      ])
      .nullable()
      .optional(),
    feesDescription: z.string().trim().max(1000).optional(),
    listingType: z.enum(["SALE", "RENT"]).optional().or(z.literal("")),
    category: categorySchema.optional().or(z.literal("")),
    city: z.string().trim().max(100).optional(),
    district: z.string().trim().max(100).optional(),
    region: z.string().max(100).optional(),
    address: z.string().trim().max(250).optional(),
    bedrooms: z.number().int().min(0).max(100).optional(),
    bathrooms: z.number().int().min(0).max(100).optional(),
    carSpaces: z.number().int().min(0).max(1000).optional(),
    yearBuilt: z
      .number()
      .int()
      .min(1800)
      .max(new Date().getUTCFullYear() + 1)
      .optional(),
    landSizeSqm: z.number().positive().max(99999999).optional(),
    buildingSizeSqm: z.number().positive().max(99999999).optional(),
    amenities: z.array(z.string().min(1).max(100)).max(50).optional(),
    media: z
      .array(
        z
          .object({
            url: z.string().max(500),
            publicId: z.string().min(1).max(250),
            order: z.number().int().min(0).max(25),
          })
          .strict(),
      )
      .max(25)
      .optional(),
  })
  .strict();
export type ListingPatch = z.infer<typeof listingPatchSchema>;
