import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import { after, before, test } from "node:test";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { createTestDatabase } from "./support/database.js";

const sessionSchema = z.object({
  user: z.object({
    id: z.string(),
    fullName: z.string().nullable(),
    role: z.string(),
    developerId: z.string().optional(),
  }),
  accessToken: z.string().min(1),
});
const propertySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  price: z.number(),
  category: z.string(),
  listingType: z.enum(["SALE", "RENT"]),
  city: z.string(),
  status: z.string(),
  media: z.array(
    z.object({ url: z.string(), publicId: z.string(), order: z.number() }),
  ),
});
const pageSchema = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    total: z.number(),
    page: z.number(),
    pageSize: z.number(),
    totalPages: z.number(),
  });
const errorSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  code: z.string(),
});
const successSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ success: z.literal(true), data });

let database: Awaited<ReturnType<typeof createTestDatabase>> | undefined;
let server: Server | undefined;
let applicationPrisma: { $disconnect(): Promise<void> } | undefined;
let baseUrl = "";
const password = "Synthetic-test-password-123!";
let tokenA = "";
let tokenB = "";
let clientToken = "";
let propertyA = "";
let propertyB = "";
let appointmentA = "";
let appointmentB = "";
let notificationA = "";
let notificationB = "";

async function request(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    cookie?: string;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const body: unknown = await response.json();
  return { response, body };
}

async function login(email: string) {
  const result = await request("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(result.response.status, 200);
  return successSchema(sessionSchema).parse(result.body).data;
}

before(
  async () => {
    database = await createTestDatabase("schema");
    // Set targeting before importing any application module. server.ts (dotenv loader) is never imported.
    Object.assign(process.env, {
      NODE_ENV: "test",
      DATABASE_URL: database.url,
      DIRECT_URL: database.url,
      JWT_SECRET: "synthetic-api-baseline-secret-only",
      REFRESH_TOKEN_SECRET: "synthetic-refresh-baseline-only",
      JWT_EXPIRES_IN: "15m",
      REFRESH_TOKEN_EXPIRES_IN_DAYS: "7",
      AUTH_COOKIE_NAME: "refresh_token",
      CORS_ORIGIN: "http://localhost:3000",
      SMTP_HOST: "127.0.0.1",
      SMTP_PORT: "15433",
      MAIL_ENCRYPTION_KEY: "11".repeat(32),
    });
    const db = database.client;
    const passwordHash = await bcrypt.hash(password, 4);
    const client = await db.user.create({
      data: {
        email: "client@example.test",
        fullName: "Test Client",
        passwordHash,
        role: "USER",
      },
    });
    const city = await db.city.create({ data: { name: "Baseline City" } });
    for (const suffix of ["a", "b"]) {
      const user = await db.user.create({
        data: {
          email: `${suffix}@example.test`,
          fullName: `Provider ${suffix}`,
          passwordHash,
          role: "PROPERTY_DEVELOPER",
        },
      });
      const developer = await db.propertyDeveloper.create({
        data: {
          userId: user.id,
          businessName: `Baseline Provider ${suffix}`,
          city: city.name,
          contactConsent: true,
          whatsappNumber: "+233200000000",
          phoneNumber: "+233200000000",
          profileImageUrl: "https://example.test/provider.webp",
          profileImagePublicId: `test/${suffix}`,
        },
      });
      const property = await db.property.create({
        data: {
          propertyDeveloperId: developer.id,
          title: `Baseline property ${suffix}`,
          slug: `baseline-property-${suffix}`,
          description: "Synthetic integration fixture",
          category: "APARTMENT",
          listingType: "SALE",
          price: "250000.00",
          address: "Synthetic address",
          cityId: city.id,
          status: "ACTIVE",
          currency: "GHS",
        },
      });
      const appointment = await db.appointment.create({
        data: {
          propertyId: property.id,
          propertyDeveloperId: developer.id,
          clientUserId: client.id,
          clientName: "Test Client",
          scheduledFor: new Date("2030-06-01T12:00:00Z"),
          history: {
            create: {
              type: "APPOINTMENT_REQUESTED",
              message: "Synthetic request",
            },
          },
        },
      });
      const notification = await db.notification.create({
        data: {
          propertyDeveloperId: developer.id,
          type: "APPOINTMENT_REQUESTED",
          title: "Test viewing",
          message: "Synthetic request received",
        },
      });
      if (suffix === "a") {
        propertyA = property.id;
        appointmentA = appointment.id;
        notificationA = notification.id;
      } else {
        propertyB = property.id;
        appointmentB = appointment.id;
        notificationB = notification.id;
      }
    }
    const { createApp } = await import("../src/app.js");
    applicationPrisma = (await import("../src/config/prisma.js")).prisma;
    server = createApp().listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address !== "string");
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;
    tokenA = (await login("a@example.test")).accessToken;
    tokenB = (await login("b@example.test")).accessToken;
    clientToken = (await login("client@example.test")).accessToken;
  },
  { timeout: 120_000 },
);

after(async () => {
  if (server)
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  await applicationPrisma?.$disconnect();
  await database?.dispose();
});

test("registration, duplicate rejection, login, refresh rotation, and logout use real persistence", async () => {
  const body = { fullName: "New Client", email: "new@example.test", password };
  const registered = await request("/auth/register", { method: "POST", body });
  assert.equal(registered.response.status, 201);
  const session = successSchema(sessionSchema).parse(registered.body).data;
  assert.equal(session.user.role, "USER");
  const stored = await database!.client.user.findUniqueOrThrow({
    where: { id: session.user.id },
  });
  assert.notEqual(stored.passwordHash, password);
  const { comparePassword } = await import("../src/utils/auth.js");
  assert(await comparePassword(password, stored.passwordHash));
  const cookie = registered.response.headers.get("set-cookie");
  assert(cookie);
  assert(cookie.includes("HttpOnly"));
  assert(cookie.includes("SameSite=Strict"));
  const duplicate = await request("/auth/register", { method: "POST", body });
  assert.equal(duplicate.response.status, 409);
  errorSchema.parse(duplicate.body);
  const loggedIn = await login(body.email);
  const refreshed = await request("/auth/refresh", {
    method: "POST",
    cookie: cookie.split(";")[0],
  });
  assert.equal(refreshed.response.status, 200);
  successSchema(sessionSchema).parse(refreshed.body);
  const reused = await request("/auth/refresh", {
    method: "POST",
    cookie: cookie.split(";")[0],
  });
  assert.equal(reused.response.status, 401);
  const rotatedCookie = refreshed.response.headers.get("set-cookie");
  assert(rotatedCookie);
  const logout = await request("/auth/logout", {
    method: "POST",
    token: loggedIn.accessToken,
  });
  assert.equal(logout.response.status, 200);
  const revoked = await request("/auth/refresh", {
    method: "POST",
    cookie: rotatedCookie.split(";")[0],
  });
  assert.equal(revoked.response.status, 401);
});

test("validation, invalid credentials, missing auth, and client-role denial return error envelopes", async () => {
  for (const [path, options, status] of [
    ["/auth/register", { method: "POST", body: { email: "invalid" } }, 400],
    [
      "/auth/login",
      {
        method: "POST",
        body: { email: "a@example.test", password: "wrong-password" },
      },
      401,
    ],
    ["/developers/me/listings", {}, 401],
    ["/developers/me/listings", { token: clientToken }, 403],
    ["/does-not-exist", {}, 404],
  ] as const) {
    const result = await request(path, options);
    assert.equal(result.response.status, status);
    errorSchema.parse(result.body);
  }
});

test("public search, pagination, detail, and related results return real response envelopes", async () => {
  const first = await request(
    "/properties?city=Baseline&sort=price_asc&pageSize=1",
  );
  assert.equal(first.response.status, 200);
  const page = successSchema(pageSchema(propertySchema)).parse(first.body).data;
  assert.equal(page.total, 2);
  assert.equal(page.items.length, 1);
  assert.equal(page.totalPages, 2);
  const locationSearch = await request("/properties?q=Baseline%20City");
  assert.equal(locationSearch.response.status, 200);
  assert.equal(
    successSchema(pageSchema(propertySchema)).parse(locationSearch.body).data
      .total,
    2,
  );
  const unmatchedSearch = await request("/properties?q=NoSuchLocation");
  assert.equal(
    successSchema(pageSchema(propertySchema)).parse(unmatchedSearch.body).data
      .total,
    0,
  );
  const detail = await request("/properties/baseline-property-a");
  assert.equal(detail.response.status, 200);
  assert.equal(
    successSchema(propertySchema).parse(detail.body).data.id,
    propertyA,
  );
  const related = await request(`/properties/${propertyA}/related`);
  assert.equal(related.response.status, 200);
  assert.equal(
    successSchema(z.array(propertySchema)).parse(related.body).data[0].id,
    propertyB,
  );
});

test("developer directory and profile are publicly available", async () => {
  const directory = await request("/developers?q=Baseline");
  assert.equal(directory.response.status, 200);
  const developer = z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    isVerified: z.boolean(),
  });
  const page = successSchema(pageSchema(developer)).parse(directory.body).data;
  assert.equal(page.total, 2);
  const profile = await request(`/developers/${page.items[0].slug}`);
  assert.equal(profile.response.status, 200);
  successSchema(developer).parse(profile.body);
});

test("favorites persist and are isolated between authenticated accounts", async () => {
  const favoriteState = successSchema(
    z.object({
      ids: z.array(z.string()),
      countDeltas: z.record(z.string(), z.number()),
    }),
  );
  const added = await request(`/favorites/${propertyA}`, {
    method: "POST",
    token: clientToken,
  });
  assert.equal(added.response.status, 200);
  assert(favoriteState.parse(added.body).data.ids.includes(propertyA));
  assert.equal(
    (
      await database!.client.property.findUniqueOrThrow({
        where: { id: propertyA },
      })
    ).favoriteCount,
    1,
  );
  const other = await request("/favorites", { token: tokenB });
  assert.deepEqual(favoriteState.parse(other.body).data.ids, []);
  await request(`/favorites/${propertyA}`, {
    method: "POST",
    token: clientToken,
  });
  const saved = await request("/favorites", { token: clientToken });
  assert.deepEqual(favoriteState.parse(saved.body).data.ids, []);
});

test("listing create/edit and incomplete-publication rejection persist, and cross-owner access is denied", async () => {
  const created = await request("/developers/me/listings", {
    method: "POST",
    token: tokenA,
    body: {
      title: "Integration draft",
      city: "Baseline City",
      category: "HOUSE",
      listingType: "RENT",
      price: 2000,
    },
  });
  assert.equal(created.response.status, 201);
  const listing = successSchema(propertySchema).parse(created.body).data;
  assert.equal(listing.status, "DRAFT");
  const edited = await request(`/developers/me/listings/${listing.id}`, {
    method: "PATCH",
    token: tokenA,
    body: { description: "Updated description" },
  });
  assert.equal(edited.response.status, 200);
  assert.equal(
    (
      await database!.client.property.findUniqueOrThrow({
        where: { id: listing.id },
      })
    ).description,
    "Updated description",
  );
  const denied = await request(`/developers/me/listings/${listing.id}`, {
    method: "PATCH",
    token: tokenB,
    body: { title: "Unauthorized" },
  });
  assert.equal(denied.response.status, 404);
  const readDenied = await request(`/developers/me/listings/${listing.id}`, {
    token: tokenB,
  });
  assert.equal(readDenied.response.status, 404);
  const published = await request(
    `/developers/me/listings/${listing.id}/status`,
    { method: "PATCH", token: tokenA, body: { status: "ACTIVE" } },
  );
  assert.equal(published.response.status, 400);

  const invalid = await request(
    `/developers/me/listings/${listing.id}/status`,
    { method: "PATCH", token: tokenA, body: { status: "ACTIVE" } },
  );
  assert.equal(invalid.response.status, 400);
  assert.equal(errorSchema.parse(invalid.body).code, "INCOMPLETE_LISTING");
});

test("appointment status and history persist with developer ownership enforced", async () => {
  const item = z.object({
    id: z.string(),
    status: z.string(),
    scheduledFor: z.string(),
    history: z.array(z.object({ type: z.string() })),
  });
  const list = await request("/developers/me/appointments", { token: tokenA });
  assert.equal(list.response.status, 200);
  assert.deepEqual(
    successSchema(pageSchema(item))
      .parse(list.body)
      .data.items.map((a) => a.id),
    [appointmentA],
  );
  const denied = await request(
    `/developers/me/appointments/${appointmentB}/status`,
    { method: "PATCH", token: tokenA, body: { status: "CONFIRMED" } },
  );
  assert.equal(denied.response.status, 404);
  const confirmed = await request(
    `/developers/me/appointments/${appointmentA}/status`,
    { method: "PATCH", token: tokenA, body: { status: "CONFIRMED" } },
  );
  assert.equal(confirmed.response.status, 200);
  const data = successSchema(item).parse(confirmed.body).data;
  assert.equal(data.status, "CONFIRMED");
  assert(data.history.some((h) => h.type === "APPOINTMENT_CONFIRMED"));
  assert.equal(
    await database!.client.appointmentHistory.count({
      where: { appointmentId: appointmentA },
    }),
    2,
  );
});

test("notification read state is persisted and cannot be changed by another developer", async () => {
  const notification = z.object({
    id: z.string(),
    body: z.string(),
    status: z.string(),
  });
  const list = await request("/developers/me/notifications", { token: tokenA });
  assert.equal(list.response.status, 200);
  const notifications = successSchema(pageSchema(notification)).parse(list.body)
    .data.items;
  assert(notifications.some((item) => item.id === notificationA));
  assert(!notifications.some((item) => item.id === notificationB));

  const denied = await request(
    `/developers/me/notifications/${notificationB}/read`,
    { method: "PATCH", token: tokenA },
  );
  assert.equal(denied.response.status, 404);
  const read = await request(
    `/developers/me/notifications/${notificationA}/read`,
    { method: "PATCH", token: tokenA },
  );
  assert.equal(read.response.status, 200);
  assert.equal(
    successSchema(notification).parse(read.body).data.status,
    "READ",
  );
  assert.equal(
    (
      await database!.client.notification.findUniqueOrThrow({
        where: { id: notificationA },
      })
    ).status,
    "READ",
  );
});

test("dashboard and analytics return the aggregate keys consumed by frontend services", async () => {
  const dashboard = await request("/developers/me/dashboard", {
    token: tokenA,
  });
  assert.equal(dashboard.response.status, 200);
  successSchema(
    z.object({
      summary: z.object({}),
      metrics: z.object({}),
      recentListings: z.array(propertySchema),
      appointmentOverview: z.object({}),
      actionNeeded: z.array(z.unknown()),
      recentNotifications: z.array(z.unknown()),
      recentActivity: z.array(z.unknown()),
    }),
  ).parse(dashboard.body);
  const analytics = await request("/developers/me/analytics?period=30d", {
    token: tokenA,
  });
  assert.equal(analytics.response.status, 200);
  successSchema(
    z.object({
      period: z.literal("30d"),
      generatedAt: z.string(),
      stats: z.array(z.unknown()),
      portfolio: z.object({
        byCategory: z.array(
          z.object({
            category: z.enum([
              "house",
              "apartment",
              "land",
              "commercial",
              "office",
            ]),
            count: z.number(),
          }),
        ),
      }),
      funnel: z.object({}),
    }),
  ).parse(analytics.body);
});
