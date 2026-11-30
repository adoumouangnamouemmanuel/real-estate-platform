import { z } from "zod";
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

export type PropertyDetails = z.infer<typeof propertyDetailsSchema>;
