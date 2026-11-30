import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  createApiFixture,
  envelope,
  sessionSchema,
} from "./support/api-fixture.js";
let f: Awaited<ReturnType<typeof createApiFixture>>;
before(
  async () => {
    f = await createApiFixture();
  },
  { timeout: 120000 },
);
after(async () => {
  await f?.dispose();
});
const idSchema = z.object({ id: z.string() });
test("expired recovery tokens cannot change credentials or revoke valid sessions", async () => {
  const { tokenHash } = await import("../src/utils/auth.js");
  const token = "cd".repeat(32);
  await f.db.passwordReset.create({
    data: {
      userId: f.client.id,
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() - 1000),
    },
  });
  const validation = await f.request(`/auth/reset-password/${token}`);
  assert.deepEqual(
    envelope(z.object({ valid: z.boolean(), expired: z.boolean() })).parse(
      validation.body,
    ).data,
    { valid: false, expired: true },
  );
  assert.equal(
    (
      await f.request("/auth/reset-password", {
        method: "POST",
        body: { token, password: "Rejected-change-123!" },
      })
    ).status,
    400,
  );
  assert.equal(
    (await f.request("/favorites", { token: f.clientSession.accessToken }))
      .status,
    200,
  );
});
test("lookup seeds are repeatable without duplicate cities, districts, or amenities", async () => {
  const { seedLocations } =
    await import("../../database/full-database-design/seeds/locations.seed.js");
  const { seedFeatures } =
    await import("../../database/full-database-design/seeds/features.seed.js");
  await seedLocations(f.db);
  await seedFeatures(f.db);
  const counts = async () =>
    Promise.all([
      f.db.city.count(),
      f.db.district.count(),
      f.db.feature.count(),
    ]);
  const initial = await counts();
  await seedLocations(f.db);
  await seedFeatures(f.db);
  assert.deepEqual(await counts(), initial);
  assert(initial.every((count) => count > 0));
});
test("dashboard counts all unread messages while limiting previews and normalizing legacy types", async () => {
  await f.db.notification.createMany({
    data: Array.from({ length: 8 }, (_, i) => ({
      propertyDeveloperId: f.a.profile.id,
      type: "PROPERTY_LIKED" as const,
      title: `Legacy ${i}`,
      message: "Preserved content",
    })),
  });
  const expected = await f.db.notification.count({
    where: { propertyDeveloperId: f.a.profile.id, status: "UNREAD" },
  });
  const result = await f.request("/developers/me/dashboard", {
    token: f.sessionA.accessToken,
  });
  assert.equal(result.status, 200);
  const dashboard = envelope(
    z.object({
      metrics: z.object({ unreadNotifications: z.number() }),
      recentNotifications: z.array(z.object({ type: z.string() })),
    }),
  ).parse(result.body).data;
  assert.equal(dashboard.metrics.unreadNotifications, expected);
  assert.equal(dashboard.recentNotifications.length, 5);
  assert(dashboard.recentNotifications.every((item) => item.type === "SYSTEM"));
});
test("health/readiness and public lookups work against the migrated database", async () => {
  const response = await fetch(f.url.replace("/api/v1", "/api/ready"));
  assert.equal(response.status, 200);
  const locations = await f.request("/locations");
  assert.equal(locations.status, 200);
  assert(
    envelope(z.array(z.object({ name: z.string() })))
      .parse(locations.body)
      .data.some((c) => c.name === "Accra"),
  );
});

test("registration creates a pending provider atomically and cannot self-assign admin or verified status", async () => {
  const email = `provider-${randomUUID()}@example.test`,
    payload = {
      fullName: "Pending provider",
      email,
      password: f.password,
      role: "PROPERTY_DEVELOPER",
      businessName: "Pending business",
      city: "Accra",
      whatsappNumber: "+233200000000",
      contactConsent: true,
    };
  const result = await f.request("/auth/register", {
    method: "POST",
    body: payload,
  });
  assert.equal(result.status, 201);
  const session = envelope(sessionSchema).parse(result.body).data;
  assert(session.user.developerId);
  assert.equal(
    (
      await f.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: session.user.developerId },
      })
    ).approvalStatus,
    "PENDING",
  );
  const draft = await f.request("/developers/me/listings", {
    method: "POST",
    token: session.accessToken,
    body: { title: "Pending draft" },
  });
  assert.equal(draft.status, 201);
  const id = envelope(idSchema).parse(draft.body).data.id;
  assert.equal(
    (
      await f.request(`/developers/me/listings/${id}/status`, {
        method: "PATCH",
        token: session.accessToken,
        body: { status: "ACTIVE" },
      })
    ).status,
    403,
  );
  const badCity = await f.request("/auth/register", {
    method: "POST",
    body: { ...payload, email: `bad-${email}`, city: "Nonexistent" },
  });
  assert.equal(badCity.status, 400);
  assert.equal(await f.db.user.count({ where: { email: `bad-${email}` } }), 0);
  assert.equal(
    (
      await f.request("/auth/register", {
        method: "POST",
        body: { ...payload, email: `admin-${email}`, role: "ADMIN" },
      })
    ).status,
    400,
  );
  const pending = await f.db.propertyDeveloper.findUniqueOrThrow({
    where: { id: session.user.developerId },
  });
  assert.equal(pending.isVerified, false);
});

test("administrator approval/verification is audited and cannot be performed by clients or developers", async () => {
  const path = `/admin/developers/${f.a.profile.id}`;
  for (const token of [
    undefined,
    f.clientSession.accessToken,
    f.sessionB.accessToken,
  ])
    assert.equal(
      (
        await f.request(path, {
          method: "PATCH",
          token,
          body: { approvalStatus: "APPROVED", reason: "Identity checked" },
        })
      ).status,
      token ? 403 : 401,
    );
  const result = await f.request(path, {
    method: "PATCH",
    token: f.adminSession.accessToken,
    body: {
      isVerified: true,
      reason: "Identity checked via private evidence reference TEST-001",
    },
  });
  assert.equal(result.status, 200);
  assert.equal(
    await f.db.auditEvent.count({
      where: { targetId: f.a.profile.id, actorId: f.admin.id },
    }),
    1,
  );
  assert.equal(
    (
      await f.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: f.a.profile.id },
      })
    ).verifiedBy,
    f.admin.id,
  );
  assert.equal(
    (
      await f.request("/developers/me/listings", {
        token: f.adminSession.accessToken,
      })
    ).status,
    403,
  );
});

test("suspending a provider invalidates active sessions and hides listings immediately", async () => {
  const email = `suspend-${randomUUID()}@example.test`;
  const user = await f.db.user.create({
    data: {
      email,
      passwordHash: (
        await f.db.user.findUniqueOrThrow({ where: { id: f.a.user.id } })
      ).passwordHash,
      role: "PROPERTY_DEVELOPER",
    },
  });
  const provider = await f.db.propertyDeveloper.create({
    data: {
      userId: user.id,
      city: "Accra",
      phoneNumber: "+233200000000",
      whatsappNumber: "+233200000000",
      profileImageUrl: "",
      profileImagePublicId: "",
    },
  });
  const property = await f.property(provider.id),
    session = await f.login(email);
  assert.equal(
    (
      await f.request(`/admin/developers/${provider.id}`, {
        method: "PATCH",
        token: f.adminSession.accessToken,
        body: {
          approvalStatus: "SUSPENDED",
          reason: "Confirmed pilot test suspension",
        },
      })
    ).status,
    200,
  );
  assert.equal((await f.request(`/properties/${property.slug}`)).status, 404);
  assert.equal(
    (await f.request("/developers/me/listings", { token: session.accessToken }))
      .status,
    401,
  );
  assert.equal(
    (
      await f.request("/auth/refresh", {
        method: "POST",
        cookie: session.cookie,
      })
    ).status,
    401,
  );
});

test("public and protected query validation rejects malformed pagination, dates, price ranges, and arrays", async () => {
  for (const suffix of [
    "page=-1",
    "page=NaN",
    "pageSize=101",
    "page=1.2",
    "category=invalid",
    "minPrice=-1",
    "minPrice=10&maxPrice=5",
    "q[]=x",
  ])
    assert.equal((await f.request(`/properties?${suffix}`)).status, 400);
  assert.equal(
    (
      await f.request("/developers/me/appointments?pageSize=1000", {
        token: f.sessionA.accessToken,
      })
    ).status,
    400,
  );
});

test("concurrent refresh requests permit only one successful rotation", async () => {
  const login = await f.login(f.client.email);
  const results = await Promise.all([
    f.request("/auth/refresh", { method: "POST", cookie: login.cookie }),
    f.request("/auth/refresh", { method: "POST", cookie: login.cookie }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
});

test("cookie origins are checked and bearer authentication rejects malformed tokens", async () => {
  assert.equal(
    (
      await f.request("/auth/refresh", {
        method: "POST",
        cookie: f.sessionA.cookie,
        origin: "https://attacker.example",
      })
    ).status,
    403,
  );
  assert.equal(
    (await f.request("/developers/me/listings", { token: "forged.jwt.token" }))
      .status,
    401,
  );
});

test("password recovery stores only hashed/encrypted secrets and delivers a working single-use reset through SMTP", async () => {
  const email = `recovery-${randomUUID()}@example.test`;
  const register = await f.request("/auth/register", {
    method: "POST",
    body: { fullName: "Recovery client", email, password: f.password },
  });
  assert.equal(register.status, 201);
  const initial = envelope(sessionSchema).parse(register.body).data;
  assert.equal(
    (
      await f.request("/auth/forgot-password", {
        method: "POST",
        body: { email },
      })
    ).status,
    200,
  );
  const row = await f.db.passwordReset.findFirstOrThrow({
      where: { userId: initial.user.id },
    }),
    mail = await f.db.mailOutbox.findFirstOrThrow({
      where: { recipient: email },
    });
  assert.match(row.tokenHash, /^[a-f0-9]{64}$/);
  assert(!mail.body.includes("http"));
  const { deliverPendingMail } =
    await import("../src/modules/mail/mail.service.js");
  await deliverPendingMail();
  const messages = z
    .object({
      messages: z.array(
        z.object({
          ID: z.string(),
          To: z.array(z.object({ Address: z.string() })),
        }),
      ),
    })
    .parse(
      await (await fetch("http://127.0.0.1:15434/api/v1/messages")).json(),
    );
  const message = messages.messages.find((m) =>
    m.To.some((to) => to.Address === email),
  );
  assert(message);
  const content = z
    .object({ Text: z.string() })
    .parse(
      await (
        await fetch(`http://127.0.0.1:15434/api/v1/message/${message.ID}`)
      ).json(),
    );
  const raw = content.Text.match(/token=([a-f0-9]{64})/)?.[1];
  assert(raw);
  assert.notEqual(raw, row.tokenHash);
  const reset = () =>
    f.request("/auth/reset-password", {
      method: "POST",
      body: { token: raw, password: "New-synthetic-password-123!" },
    });
  const results = await Promise.all([reset(), reset()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  assert.equal(
    (await f.request("/favorites", { token: initial.accessToken })).status,
    401,
  );
  assert.equal(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email, password: f.password },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email, password: "New-synthetic-password-123!" },
      })
    ).status,
    200,
  );
  assert.equal(
    (await f.db.mailOutbox.findUniqueOrThrow({ where: { id: mail.id } })).body,
    "",
  );
});

test("rate limits return a retry hint rather than allowing unlimited anonymous reports", async () => {
  const responses: Array<Awaited<ReturnType<typeof f.request>>> = [];
  for (let i = 0; i < 6; i++)
    responses.push(
      await f.request("/reports", {
        method: "POST",
        body: {
          targetType: "PROPERTY",
          targetId: f.propertyA.id,
          reason: "Repeated synthetic report",
        },
      }),
    );
  assert(
    responses.some((r) => r.status === 429 && r.headers.has("retry-after")),
  );
});
