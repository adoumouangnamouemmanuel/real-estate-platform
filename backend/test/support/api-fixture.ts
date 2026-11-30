import type { User, PropertyDeveloper, Prisma } from "@prisma/client";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createTestDatabase } from "./database.js";
export const envelope = <T extends z.ZodType>(schema: T) =>
  z.object({ success: z.literal(true), data: schema });
export const sessionSchema = z.object({
  user: z.object({
    id: z.string(),
    role: z.string(),
    developerId: z.string().optional(),
  }),
  accessToken: z.string(),
});
export const errorSchema = z.object({
  success: z.literal(false),
  code: z.string(),
  message: z.string(),
});
export async function createApiFixture(
  port = 0,
  options: { mailEnabled?: boolean; storageDriver?: "local" | "supabase" } = {},
) {
  const database = await createTestDatabase("migrations"),
    db = database.client;
  const uploads = await mkdtemp(path.join(tmpdir(), "lumavok-upload-test-"));
  Object.assign(process.env, {
    NODE_ENV: "test",
    VERCEL: "",
    MAIL_ENABLED: options.mailEnabled === false ? "false" : "true",
    STORAGE_DRIVER: options.storageDriver ?? "local",
    MAX_UPLOAD_MB: "10",
    DATABASE_URL: database.url,
    DIRECT_URL: database.url,
    JWT_SECRET: "synthetic-integration-secret-32-chars",
    REFRESH_TOKEN_SECRET: "synthetic-refresh-secret-only",
    JWT_EXPIRES_IN: "15m",
    AUTH_COOKIE_NAME: "refresh_token",
    CORS_ORIGIN: "http://localhost:3000",
    PUBLIC_WEB_URL: "http://localhost:3000",
    PUBLIC_API_URL: "http://localhost:4000",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: "15433",
    MAIL_FROM: "test@example.test",
    MAIL_ENCRYPTION_KEY: "22".repeat(32),
    UPLOAD_DIR: uploads,
  });
  const { createApp } = await import("../../src/app.js");
  const { prisma } = await import("../../src/config/prisma.js");
  const { hashPassword } = await import("../../src/utils/auth.js");
  const password = "Synthetic-test-password-123!",
    passwordHash = await hashPassword(password);
  const client = await db.user.create({
    data: {
      email: "client@example.test",
      passwordHash,
      role: "USER",
      fullName: "Test client",
    },
  });
  const admin = await db.user.create({
    data: {
      email: "admin@example.test",
      passwordHash,
      role: "ADMIN",
      fullName: "Test admin",
    },
  });
  const city = await db.city.create({ data: { name: "Accra" } });
  const providers: Array<{ user: User; profile: PropertyDeveloper }> = [];
  for (const suffix of ["a", "b"]) {
    const user = await db.user.create({
      data: {
        email: `${suffix}@example.test`,
        passwordHash,
        role: "PROPERTY_DEVELOPER",
        fullName: `Provider ${suffix}`,
      },
    });
    const profile = await db.propertyDeveloper.create({
      data: {
        userId: user.id,
        businessName: `Test provider ${suffix}`,
        city: city.name,
        whatsappNumber: "+233200000000",
        phoneNumber: "+233200000000",
        profileImageUrl: "",
        profileImagePublicId: "",
        contactConsent: true,
      },
    });
    providers.push({ user, profile });
  }
  const [a, b] = providers;
  async function property(
    owner = a.profile.id,
    patch: Partial<Prisma.PropertyUncheckedCreateInput> = {},
  ) {
    return db.property.create({
      data: {
        title: "Synthetic listing",
        slug: randomUUID(),
        description: "Test description",
        address: "Test address",
        category: "HOUSE",
        listingType: "SALE",
        price: "1500.00",
        currency: "GHS",
        feesDescription: "No additional fees for this synthetic fixture",
        cityId: city.id,
        status: "ACTIVE",
        propertyDeveloperId: owner,
        ...patch,
      },
    });
  }
  const propertyA = await property(),
    propertyB = await property(b.profile.id);
  const server = createApp().listen(port, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/v1`;
  async function request(
    route: string,
    options: {
      method?: string;
      token?: string;
      body?: unknown;
      cookie?: string;
      origin?: string;
      key?: string;
      form?: FormData;
    } = {},
  ) {
    const headers: Record<string, string> = {};
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    if (options.cookie) headers.Cookie = options.cookie;
    if (options.origin) headers.Origin = options.origin;
    if (options.key) headers["Idempotency-Key"] = options.key;
    if (options.body !== undefined)
      headers["Content-Type"] = "application/json";
    const response = await fetch(url + route, {
      method: options.method ?? "GET",
      headers,
      body:
        options.form ??
        (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
    const body: unknown = await response.json();
    return { status: response.status, headers: response.headers, body };
  }
  async function login(email: string) {
    const r = await request("/auth/login", {
      method: "POST",
      body: { email, password },
    });
    assert.equal(r.status, 200);
    return {
      ...envelope(sessionSchema).parse(r.body).data,
      cookie: r.headers.get("set-cookie")!.split(";")[0],
    };
  }
  const sessionA = await login(a.user.email),
    sessionB = await login(b.user.email),
    clientSession = await login(client.email),
    adminSession = await login(admin.email);
  return {
    db,
    request,
    login,
    password,
    a,
    b,
    client,
    admin,
    city,
    property,
    propertyA,
    propertyB,
    sessionA,
    sessionB,
    clientSession,
    adminSession,
    url,
    async dispose() {
      await new Promise<void>((resolve, reject) =>
        server.close((e) => (e ? reject(e) : resolve())),
      );
      await prisma.$disconnect();
      await database.dispose();
      const resolved = path.resolve(uploads);
      if (
        !resolved.startsWith(
          path.resolve(tmpdir()) + path.sep + "lumavok-upload-test-",
        )
      )
        throw new Error("Unsafe temporary path");
      await rm(resolved, { recursive: true, force: true });
    },
  };
}
