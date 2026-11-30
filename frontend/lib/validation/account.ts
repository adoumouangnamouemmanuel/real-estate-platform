import { z } from "zod";

export const accountFormSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  provider: z
    .object({
      revision: z.iso.datetime(),
      businessName: z.string().trim().min(2).max(120),
      city: z.string().trim().min(1).max(100),
      bio: z.string().trim().max(3000),
      whatsappNumber: z
        .string()
        .regex(
          /^\+[1-9]\d{7,14}$/,
          "Enter a WhatsApp number with country code, for example +233200000000.",
        ),
      phoneNumber: z
        .string()
        .max(30)
        .regex(/^(\+?[0-9 ()-]{7,30})?$/, "Enter a valid phone number."),
      address: z.string().trim().max(300),
      yearsOfExperience: z.number().int().min(0).max(100).nullable(),
      specialization: z.string().trim().max(300),
      languagesSpoken: z.string().trim().max(200),
      contactConsent: z.boolean(),
    })
    .nullable(),
});
export type AccountFormValues = z.infer<typeof accountFormSchema>;
