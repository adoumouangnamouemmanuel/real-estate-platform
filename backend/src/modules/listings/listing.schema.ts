import { z } from "zod";
import { Prisma } from "@prisma/client";
export const propertyDetailsSchema = z
  .object({
    furnishing: z
      .enum(["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"])
      .optional(),
    condition: z
      .enum(["NEW", "GOOD", "RENOVATION", "UNDER_CONSTRUCTION"])
      .optional(),
    livingRooms: z.number().int().min(0).max(100).optional(),
    kitchens: z.number().int().min(0).max(100).optional(),
    floorNumber: z.number().int().min(-5).max(200).optional(),
    totalFloors: z.number().int().min(1).max(200).optional(),
    waterSupply: z
      .enum(["MAINS", "BOREHOLE", "WELL", "TANK", "NONE"])
      .optional(),
    electricity: z.enum(["GRID", "SOLAR", "GENERATOR", "NONE"]).optional(),
    roadAccess: z.enum(["PAVED", "UNPAVED"]).optional(),
    landDocument: z
      .enum(["TITLE_DEED", "ALLOCATION_LETTER", "OTHER", "NOT_PROVIDED"])
      .optional(),
    documentNotes: z.string().trim().max(1500).optional(),
    availableFrom: z.iso.date().optional(),
    minimumLeaseMonths: z.number().int().min(1).max(120).optional(),
    depositMonths: z.number().int().min(0).max(36).optional(),
    additional: z
      .array(
        z
          .object({
            label: z.string().trim().max(80),
            value: z.string().trim().max(500),
          })
          .strict(),
      )
      .max(12)
      .optional(),
  })
  .strict();
export const categorySchema = z
  .string()
  .transform((v) => v.toUpperCase())
  .pipe(z.enum(["APARTMENT", "HOUSE", "LAND", "COMMERCIAL", "OFFICE"]));
export const listingPatchSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(10000).optional(),
    countryCode: z.enum(["BF", "GH", "CM"]).optional(),
    details: propertyDetailsSchema.optional(),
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
        z.enum(["GHS", "XOF", "XAF"]),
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
    bedrooms: z.number().int().min(0).max(100).nullable().optional(),
    bathrooms: z.number().int().min(0).max(100).nullable().optional(),
    carSpaces: z.number().int().min(0).max(1000).nullable().optional(),
    yearBuilt: z
      .number()
      .int()
      .min(1800)
      .max(new Date().getUTCFullYear() + 1)
      .nullable()
      .optional(),
    landSizeSqm: z.number().positive().max(99999999).nullable().optional(),
    buildingSizeSqm: z.number().positive().max(99999999).nullable().optional(),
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
