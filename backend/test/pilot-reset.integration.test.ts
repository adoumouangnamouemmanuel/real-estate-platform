import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { z } from "zod";
import {
  createApiFixture,
  envelope,
  sessionSchema,
} from "./support/api-fixture.js";
let resetPilotAccounts: typeof import("../src/modules/admin/pilot-reset.service.js").resetPilotAccounts;
let f: Awaited<ReturnType<typeof createApiFixture>>;
before(
  async () => {
    f = await createApiFixture();
    ({ resetPilotAccounts } =
      await import("../src/modules/admin/pilot-reset.service.js"));
  },
  { timeout: 120000 },
);
after(async () => f?.dispose());
const input = {
  email: "owner-reset@example.test",
  password: "Synthetic-reset-password-123!",
  expectedUsers: 4,
  expectedProperties: 2,
};
test("pilot reset refuses a stale source count without deleting accounts", async () => {
  await assert.rejects(
    resetPilotAccounts(f.db, { ...input, expectedUsers: 99 }),
    /counts changed/,
  );
  assert.equal(await f.db.user.count(), 4);
});
test("a late audit failure rolls back account removal and listing transfers", async () => {
  await f.db.$executeRawUnsafe(
    `CREATE FUNCTION reject_reset_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='PILOT_ACCOUNTS_RESET' THEN RAISE EXCEPTION 'synthetic failure'; END IF; RETURN NEW; END $$`,
  );
  await f.db.$executeRawUnsafe(
    "CREATE TRIGGER reject_reset_audit BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION reject_reset_audit()",
  );
  try {
    await assert.rejects(resetPilotAccounts(f.db, input));
    assert.equal(await f.db.user.count(), 4);
    assert.equal(
      (await f.db.property.findUniqueOrThrow({ where: { id: f.propertyA.id } }))
        .propertyDeveloperId,
      f.a.profile.id,
    );
    assert.equal(await f.db.user.count({ where: { email: input.email } }), 0);
  } finally {
    await f.db.$executeRawUnsafe(
      "DROP TRIGGER reject_reset_audit ON audit_event",
    );
    await f.db.$executeRawUnsafe("DROP FUNCTION reject_reset_audit()");
  }
});
test("pilot reset retains every listing and media reference under one administrator", async () => {
  await f.db.propertyMedia.create({
    data: {
      propertyId: f.propertyA.id,
      url: "https://images.example.test/original.webp",
      publicId: "legacy-image",
      mediaType: "IMAGE",
      order: 0,
    },
  });
  await f.request(`/favorites/${f.propertyA.id}`, {
    method: "PUT",
    token: f.clientSession.accessToken,
    body: { saved: true },
  });
  const result = await resetPilotAccounts(f.db, input);
  assert.equal(result.removedAccounts, 4);
  assert.equal(result.preservedListings, 2);
  assert.equal(result.preservedMedia, 1);
  const admin = await f.db.user.findUniqueOrThrow({
    where: { email: input.email },
    include: { developerProfile: true },
  });
  assert.equal(admin.role, "ADMIN");
  assert.equal(admin.developerProfile?.approvalStatus, "PENDING");
  assert.equal(await f.db.user.count(), 1);
  const property = await f.db.property.findUniqueOrThrow({
    where: { id: f.propertyA.id },
    include: { media: true },
  });
  assert.equal(property.title, f.propertyA.title);
  assert.equal(property.slug, f.propertyA.slug);
  assert.equal(property.price.toString(), f.propertyA.price.toString());
  assert.equal(property.media[0].publicId, "legacy-image");
  assert.equal(property.favoriteCount, 0);
  assert.equal(property.propertyDeveloperId, admin.developerProfile?.id);
  const login = await f.request("/auth/login", {
    method: "POST",
    body: { email: input.email, password: input.password },
  });
  assert.equal(login.status, 200);
  const session = envelope(sessionSchema).parse(login.body).data;
  assert.equal(
    (await f.request("/admin/developers", { token: session.accessToken }))
      .status,
    200,
  );
  const portfolio = await f.request("/admin/portfolio", {
    token: session.accessToken,
  });
  assert.equal(portfolio.status, 200);
  assert.equal(
    envelope(z.object({ items: z.array(z.object({ id: z.string() })) })).parse(
      portfolio.body,
    ).data.items.length,
    2,
  );
  assert.equal(
    (await f.request("/developers/me/listings", { token: session.accessToken }))
      .status,
    403,
  );
  assert.equal(
    (await f.request("/favorites", { token: f.clientSession.accessToken }))
      .status,
    401,
  );
});
test("an explicitly reset existing administrator keeps its identity and loses old sessions", async () => {
  const before = await f.db.user.findUniqueOrThrow({
    where: { email: input.email },
  });
  const login = await f.request("/auth/login", {
    method: "POST",
    body: { email: input.email, password: input.password },
  });
  const session = envelope(sessionSchema).parse(login.body).data;
  const nextPassword = "Another-synthetic-reset-123!";
  const result = await resetPilotAccounts(f.db, {
    ...input,
    password: nextPassword,
    expectedUsers: 1,
  });
  assert.equal(result.reusedTargetIdentity, true);
  assert.equal(result.removedAccounts, 0);
  assert.equal(
    (await f.db.user.findUniqueOrThrow({ where: { email: input.email } })).id,
    before.id,
  );
  assert.equal(
    (await f.request("/admin/developers", { token: session.accessToken }))
      .status,
    401,
  );
  assert.equal(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email: input.email, password: nextPassword },
      })
    ).status,
    200,
  );
});
