import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { z } from "zod";
import { createApiFixture } from "./support/api-fixture.js";

let fixture: Awaited<ReturnType<typeof createApiFixture>>;
const snapshot = z.object({
  data: z.object({
    user: z.object({
      id: z.string(),
      fullName: z.string(),
      email: z.string(),
      role: z.string(),
    }),
    provider: z
      .object({
        id: z.string(),
        revision: z.string(),
        approvalStatus: z.string(),
        isVerified: z.boolean(),
        bio: z.string(),
      })
      .nullable(),
  }),
});
before(async () => {
  fixture = await createApiFixture();
});
after(async () => {
  await fixture?.dispose();
});
async function profile(token = fixture.sessionA.accessToken) {
  const response = await fixture.request("/account/profile", { token });
  assert.equal(response.status, 200);
  return snapshot.parse(response.body).data;
}
const patch = (body: unknown, token = fixture.sessionA.accessToken) =>
  fixture.request("/account/profile", { method: "PATCH", body, token });

test("profile reads and writes require authentication and never expose credentials", async () => {
  assert.equal((await fixture.request("/account/profile")).status, 401);
  assert.equal(
    (
      await fixture.request("/account/profile", {
        method: "PATCH",
        body: { fullName: "Other" },
      })
    ).status,
    401,
  );
  const response = await fixture.request(
    "/account/profile?userId=" + fixture.b.user.id,
    { token: fixture.sessionA.accessToken },
  );
  const data = snapshot.parse(response.body).data;
  assert.equal(data.user.id, fixture.a.user.id);
  assert.equal(data.provider?.id, fixture.a.profile.id);
  const raw = JSON.stringify(response.body);
  for (const key of [
    "passwordHash",
    "sessionVersion",
    "refreshToken",
    fixture.b.user.email,
  ])
    assert(!raw.includes(key));
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(
    z
      .object({ data: z.array(z.string()) })
      .parse((await fixture.request("/developers/locations")).body).data,
    ["Accra"],
  );
});

test("a seeker can edit their display name but cannot write business-profile fields", async () => {
  const token = fixture.clientSession.accessToken;
  assert.equal((await profile(token)).provider, null);
  assert.equal(
    (await patch({ fullName: "Updated seeker" }, token)).status,
    200,
  );
  const forbidden = await patch(
    {
      fullName: "Must roll back",
      provider: { revision: new Date().toISOString(), bio: "Not a provider" },
    },
    token,
  );
  assert.equal(forbidden.status, 403);
  assert.equal((await profile(token)).user.fullName, "Updated seeker");
});

test("strict profile schemas reject ownership, role, email, credential and verification assignment", async () => {
  const current = await profile();
  assert(current.provider);
  for (const body of [
    { userId: fixture.b.user.id, fullName: "Impersonation" },
    { role: "ADMIN", email: "other@example.test" },
    { passwordHash: "untrusted", fullName: "Other" },
    {
      provider: {
        revision: current.provider.revision,
        id: fixture.b.profile.id,
        bio: "Other profile",
      },
    },
    {
      provider: {
        revision: current.provider.revision,
        isVerified: true,
        approvalStatus: "APPROVED",
      },
    },
  ])
    assert.equal((await patch(body)).status, 400);
  assert.equal(
    (
      await fixture.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: fixture.b.profile.id },
      })
    ).bio,
    null,
  );
  assert.equal(
    (
      await fixture.db.user.findUniqueOrThrow({
        where: { id: fixture.a.user.id },
      })
    ).role,
    "PROPERTY_DEVELOPER",
  );
});

test("profile validation rejects invalid names, contact numbers, sizes, dates and experience", async () => {
  const current = await profile();
  assert(current.provider);
  for (const body of [
    {},
    { fullName: " " },
    { provider: { revision: "not-a-date", bio: "Text" } },
    {
      provider: {
        revision: current.provider.revision,
        whatsappNumber: "javascript:alert(1)",
      },
    },
    {
      provider: { revision: current.provider.revision, yearsOfExperience: -1 },
    },
    {
      provider: { revision: current.provider.revision, yearsOfExperience: 1.5 },
    },
    {
      provider: { revision: current.provider.revision, bio: "x".repeat(3001) },
    },
  ])
    assert.equal((await patch(body)).status, 400);
});

test("contact and biography edits persist without altering approval or other accounts", async () => {
  await fixture.db.propertyDeveloper.update({
    where: { id: fixture.a.profile.id },
    data: { isVerified: true },
  });
  const current = await profile();
  assert(current.provider);
  const response = await patch({
    fullName: "Provider updated",
    provider: {
      revision: current.provider.revision,
      bio: "An updated biography",
      phoneNumber: "+233200000001",
      yearsOfExperience: 0,
      specialization: "Residential property",
      languagesSpoken: "French, English",
    },
  });
  assert.equal(response.status, 200);
  const updated = await profile();
  assert.equal(updated.user.fullName, "Provider updated");
  assert.equal(updated.provider?.bio, "An updated biography");
  assert.equal(updated.provider?.approvalStatus, "APPROVED");
  assert.equal(updated.provider?.isVerified, true);
  assert.equal(
    (
      await fixture.db.user.findUniqueOrThrow({
        where: { id: fixture.b.user.id },
      })
    ).fullName,
    fixture.b.user.fullName,
  );
  const event = await fixture.db.auditEvent.findFirstOrThrow({
    where: { actorId: fixture.a.user.id, action: "PROVIDER_PROFILE_UPDATE" },
  });
  assert(!event.reason.includes("An updated biography"));
  assert(event.reason.includes("bio"));
});

test("stale updates return conflict and roll back the account name and audit together", async () => {
  const stale = await profile();
  assert(stale.provider);
  await fixture.db.propertyDeveloper.update({
    where: { id: fixture.a.profile.id },
    data: { bio: "Updated elsewhere" },
  });
  const audits = await fixture.db.auditEvent.count();
  assert.equal(
    (
      await patch({
        fullName: "Must not persist",
        provider: { revision: stale.provider.revision, bio: "Stale content" },
      })
    ).status,
    409,
  );
  assert.equal((await profile()).user.fullName, "Provider updated");
  assert.equal((await profile()).provider?.bio, "Updated elsewhere");
  assert.equal(await fixture.db.auditEvent.count(), audits);
});

test("concurrent edits to the same revision allow only one writer", async () => {
  const current = await profile();
  assert(current.provider);
  const results = await Promise.all([
    patch({
      provider: { revision: current.provider.revision, bio: "Writer one" },
    }),
    patch({
      provider: { revision: current.provider.revision, bio: "Writer two" },
    }),
  ]);
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
  assert(
    ["Writer one", "Writer two"].includes(
      (await profile()).provider?.bio ?? "",
    ),
  );
});

test("public contact availability follows consent without exposing private account email or office address", async () => {
  const token = fixture.sessionB.accessToken;
  const current = await profile(token);
  assert(current.provider);
  assert.equal(
    (
      await patch(
        {
          provider: {
            revision: current.provider.revision,
            contactConsent: false,
            address: "Private office address",
            city: "Bobo-Dioulasso",
          },
        },
        token,
      )
    ).status,
    200,
  );
  assert.deepEqual(
    z
      .object({ data: z.array(z.string()) })
      .parse((await fixture.request("/developers/locations")).body).data,
    ["Accra", "Bobo-Dioulasso"],
  );
  const response = await fixture.request("/developers/" + fixture.b.profile.id);
  const data = z
    .object({
      data: z.object({ contactAvailable: z.boolean(), email: z.string() }),
    })
    .parse(response.body).data;
  assert.equal(data.contactAvailable, false);
  assert.equal(data.email, "");
  assert(!JSON.stringify(response.body).includes("Private office address"));
  assert.equal(
    (
      await fixture.request(
        "/developers/" + fixture.b.profile.id + "/whatsapp-link",
      )
    ).status,
    404,
  );
});

test("renaming a verified business requires review and preserves listing ownership and statuses", async () => {
  const current = await profile();
  assert(current.provider);
  const response = await patch({
    provider: {
      revision: current.provider.revision,
      businessName: "New reviewed identity",
    },
  });
  assert.equal(response.status, 200);
  const updated = await profile();
  assert.equal(updated.provider?.approvalStatus, "PENDING");
  assert.equal(updated.provider?.isVerified, false);
  const listing = await fixture.db.property.findUniqueOrThrow({
    where: { id: fixture.propertyA.id },
  });
  assert.equal(listing.propertyDeveloperId, fixture.a.profile.id);
  assert.equal(listing.status, fixture.propertyA.status);
  assert.equal(
    (await fixture.request("/properties/" + fixture.propertyA.slug)).status,
    404,
  );
  assert.equal(
    (await fixture.request("/developers/" + fixture.a.profile.id)).status,
    404,
  );
  assert.equal(
    (await fixture.request("/developers/" + fixture.b.profile.id)).status,
    200,
  );
  assert.equal(
    (
      await fixture.db.propertyDeveloper.findUniqueOrThrow({
        where: { id: fixture.a.profile.id },
      })
    ).verifiedSince,
    null,
  );
});

test("suspended and disabled accounts cannot read or write profiles", async () => {
  await fixture.db.propertyDeveloper.update({
    where: { id: fixture.b.profile.id },
    data: { approvalStatus: "SUSPENDED" },
  });
  assert.equal(
    (
      await fixture.request("/account/profile", {
        token: fixture.sessionB.accessToken,
      })
    ).status,
    403,
  );
  assert.equal(
    (await patch({ fullName: "Blocked" }, fixture.sessionB.accessToken)).status,
    403,
  );
  await fixture.db.user.update({
    where: { id: fixture.client.id },
    data: { disabledAt: new Date() },
  });
  assert.equal(
    (
      await fixture.request("/account/profile", {
        token: fixture.clientSession.accessToken,
      })
    ).status,
    401,
  );
});
