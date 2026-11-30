import { z } from "zod";
const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());
const password = z.string().min(8).max(128);
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(1).max(100),
    email,
    password,
    role: z.enum(["USER", "PROPERTY_DEVELOPER"]).default("USER"),
    businessName: z.string().trim().min(2).max(120).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    whatsappNumber: z
      .string()
      .regex(/^\+[1-9]\d{7,14}$/)
      .optional(),
    contactConsent: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === "PROPERTY_DEVELOPER")
      for (const field of [
        "businessName",
        "city",
        "whatsappNumber",
        "contactConsent",
      ] as const)
        if (!value[field])
          ctx.addIssue({
            code: "custom",
            path: [field],
            message: "Required for property providers",
          });
  });
export const forgotPasswordSchema = z.object({ email });
export const resetPasswordSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password,
});
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
