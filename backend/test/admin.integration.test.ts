import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApiFixture } from "./support/api-fixture.js";
import { z } from "zod";

let fixture: Awaited<ReturnType<typeof createApiFixture>>;
before(async () => {
  fixture = await createApiFixture();
  await fixture.db.propertyDeveloper.updateMany({
    data: { approvalStatus: "PENDING" },
  });
});
after(async () => {
  await fixture?.dispose();
});

test("administrative reads require authentication and administrator authorization", async () => {
  for (const route of [
    "/admin/summary",
    "/admin/developers",
    "/admin/listings",
    "/admin/listings/" + fixture.propertyA.id,
    "/admin/developers/" + fixture.a.profile.id,
  ]) {
    assert.equal((await fixture.request(route)).status, 401);
    for (const token of [
      fixture.sessionA.accessToken,
      fixture.clientSession.accessToken,
    ])
      assert.equal((await fixture.request(route, { token })).status, 403);
  }
});

test("summary separates private portfolios from publicly visible listings", async () => {
  const result = await fixture.request("/admin/summary", {
    token: fixture.adminSession.accessToken,
  });
  assert.equal(result.status, 200);
  const { data } = z
    .object({
      data: z.object({
        providers: z.number(),
        pendingProviders: z.number(),
        listings: z.number(),
        publicListings: z.number(),
      }),
    })
    .parse(result.body);
  assert.equal(data.providers, 2);
  assert.equal(data.pendingProviders, 2);
  assert.equal(data.listings, 2);
  assert.equal(data.publicListings, 0);
});

test("private listing inspection returns real slug information without publishing", async () => {
  const result = await fixture.request(
    "/admin/listings/" + fixture.propertyA.id,
    { token: fixture.adminSession.accessToken },
  );
  assert.equal(result.status, 200);
  const { data } = z
    .object({
      data: z.object({
        slug: z.string(),
        publicHref: z.string().nullable(),
        address: z.string(),
      }),
    })
    .parse(result.body);
  assert.equal(data.slug, fixture.propertyA.slug);
  assert.equal(data.publicHref, null);
  assert.equal(
    (await fixture.request("/properties/" + fixture.propertyA.slug)).status,
    404,
  );
});

test("provider search, status filters, pagination and sensitive field selection", async () => {
  const token = fixture.adminSession.accessToken;
  const result = await fixture.request(
    "/admin/developers?q=a%40example.test&status=PENDING&pageSize=1",
    { token },
  );
  assert.equal(result.status, 200);
  const { data } = z
    .object({
      data: z.object({
        total: z.number(),
        items: z.array(
          z.object({ id: z.string(), user: z.object({ email: z.string() }) }),
        ),
      }),
    })
    .parse(result.body);
  assert.equal(data.total, 1);
  assert.equal(data.items[0].id, fixture.a.profile.id);
  assert.equal(JSON.stringify(result.body).includes("passwordHash"), false);
  for (const query of [
    "page=0",
    "pageSize=101",
    "status=INVALID",
    "q=" + "x".repeat(101),
  ])
    assert.equal(
      (await fixture.request("/admin/developers?" + query, { token })).status,
      400,
    );
  assert.equal(
    (await fixture.request("/admin/listings?status=INVALID", { token })).status,
    400,
  );
  assert.equal(
    (await fixture.request("/admin/developers/missing", { token })).status,
    404,
  );
});

test("administrator listing actions require a reason and append an audit event", async () => {
  const token = fixture.adminSession.accessToken,
    id = fixture.propertyB.id;
  assert.equal(
    (
      await fixture.request("/admin/listings/" + id, {
        method: "PATCH",
        token,
        body: { status: "SUSPENDED", reason: "" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await fixture.request("/admin/listings/" + id, {
        method: "PATCH",
        token,
        body: { status: "SUSPENDED", reason: "Synthetic moderation review" },
      })
    ).status,
    200,
  );
  assert.equal(
    (await fixture.db.property.findUniqueOrThrow({ where: { id } })).status,
    "SUSPENDED",
  );
  assert.equal(
    await fixture.db.auditEvent.count({
      where: { targetId: id, actorId: fixture.admin.id },
    }),
    1,
  );
});

test("concurrent API languages localize validation and errors without changing codes", async () => {
  const responses = await Promise.all(
    ["fr", "en", "fr", "en"].map(async (language) => {
      const response = await fetch(fixture.url + "/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept-Language": language,
        },
        body: JSON.stringify({ email: "invalid", password: "" }),
      });
      return {
        language,
        status: response.status,
        header: response.headers.get("content-language"),
        body: z
          .object({
            code: z.string(),
            message: z.string(),
            errors: z.array(
              z.object({ field: z.string(), message: z.string() }),
            ),
          })
          .parse(await response.json()),
      };
    }),
  );
  for (const result of responses) {
    assert.equal(result.status, 400);
    assert.equal(result.header, result.language);
    assert.equal(result.body.code, "VALIDATION_ERROR");
    assert.equal(
      result.body.message,
      result.language === "fr"
        ? "Vérifiez les champs du formulaire."
        : "Validation failed",
    );
    assert.equal(
      result.body.errors.some((issue) => issue.field === "email"),
      true,
    );
  }
});

test("verification and suspension persist audit evidence and invalidate the provider session", async () => {
  const token = fixture.adminSession.accessToken,
    id = fixture.a.profile.id;
  for (const body of [
    { isVerified: true, reason: "Reviewed synthetic private evidence" },
    { approvalStatus: "SUSPENDED", reason: "Synthetic suspension review" },
  ]) {
    assert.equal(
      (
        await fixture.request("/admin/developers/" + id, {
          method: "PATCH",
          token,
          body,
        })
      ).status,
      200,
    );
  }
  const provider = await fixture.db.propertyDeveloper.findUniqueOrThrow({
    where: { id },
  });
  assert.equal(provider.isVerified, true);
  assert(provider.verifiedSince);
  assert.equal(provider.verifiedBy, fixture.admin.id);
  assert.equal(provider.approvalStatus, "SUSPENDED");
  assert.equal(
    (
      await fixture.request("/developers/me/listings", {
        token: fixture.sessionA.accessToken,
      })
    ).status,
    401,
  );
  assert.equal(
    await fixture.db.auditEvent.count({
      where: { targetId: id, actorId: fixture.admin.id },
    }),
    2,
  );
  assert.equal(
    (await fixture.request("/admin/summary", { token })).status,
    200,
  );
});
