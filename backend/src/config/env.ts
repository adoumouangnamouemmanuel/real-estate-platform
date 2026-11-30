import { z } from "zod";
import { isIP } from "node:net";
const schema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    DATABASE_URL: z.url(),
    DIRECT_URL: z.url(),
    JWT_SECRET: z.string().min(32),
    JWT_EXPIRES_IN: z.string().default("15m"),
    REFRESH_TOKEN_SECRET: z.string().min(16),
    REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .max(30)
      .default(7),
    AUTH_COOKIE_NAME: z.string().default("refresh_token"),
    CORS_ORIGIN: z.url().default("http://localhost:3000"),
    PUBLIC_WEB_URL: z.url().default("http://localhost:3000"),
    PUBLIC_API_URL: z.url().default("http://localhost:4000"),
    UPLOAD_DIR: z.string().default("uploads"),
    TRUSTED_PROXY_IP: z
      .string()
      .refine(
        (value) => value === "" || isIP(value) !== 0,
        "Expected an exact proxy IP address",
      )
      .default(""),
    TEST_RATE_LIMIT_FACTOR: z.coerce.number().int().min(1).max(100).default(1),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_SECURE: z.enum(["true", "false"]).default("false"),
    MAIL_FROM: z.email().default("no-reply@example.test"),
    MAIL_ENCRYPTION_KEY: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/)
      .optional(),
  })
  .superRefine((env, context) => {
    if (env.NODE_ENV !== "test" && env.TEST_RATE_LIMIT_FACTOR !== 1)
      context.addIssue({
        code: "custom",
        message: "Test rate configuration is restricted to tests",
      });
    if (env.NODE_ENV === "production") {
      for (const key of [
        "CORS_ORIGIN",
        "PUBLIC_WEB_URL",
        "PUBLIC_API_URL",
      ] as const) {
        if (!env[key].startsWith("https://"))
          context.addIssue({
            code: "custom",
            path: [key],
            message: "HTTPS required in production",
          });
      }
      if (!env.SMTP_HOST || !env.MAIL_ENCRYPTION_KEY)
        context.addIssue({
          code: "custom",
          message: "Production requires SMTP and mail encryption configuration",
        });
    }
  });
export type Env = z.infer<typeof schema>;
let cached: Env | undefined;
export function getEnv(): Env {
  if (!cached) {
    const result = schema.safeParse(process.env);
    if (!result.success)
      throw new Error(
        `Invalid environment configuration: ${result.error.issues.map((i) => i.path.join(".")).join(", ")}`,
      );
    cached = result.data;
  }
  return cached;
}
