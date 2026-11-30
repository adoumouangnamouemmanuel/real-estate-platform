import { z } from "zod";

export const providerProfilePatch = z
  .object({
    revision: z.iso.datetime(),
    businessName: z.string().trim().min(2).max(120).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    bio: z.string().trim().max(3000).optional(),
    whatsappNumber: z
      .string()
      .regex(/^\+[1-9]\d{7,14}$/)
      .optional(),
    phoneNumber: z
      .string()
      .max(30)
      .regex(/^(\+?[0-9 ()-]{7,30})?$/)
      .optional(),
    address: z.string().trim().max(300).optional(),
    yearsOfExperience: z.number().int().min(0).max(100).nullable().optional(),
    specialization: z.string().trim().max(300).optional(),
    languagesSpoken: z.string().trim().max(200).optional(),
    contactConsent: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) => Object.keys(value).some((key) => key !== "revision"),
    "Choose a profile field to update",
  );

export const accountProfilePatch = z
  .object({
    fullName: z.string().trim().min(1).max(100).optional(),
    provider: providerProfilePatch.optional(),
  })
  .strict()
  .refine(
    (value) => value.fullName !== undefined || value.provider !== undefined,
    "Choose a profile field to update",
  );

export type AccountProfilePatch = z.infer<typeof accountProfilePatch>;
