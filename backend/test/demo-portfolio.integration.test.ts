import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  createApiFixture,
  envelope,
  sessionSchema,
} from "./support/api-fixture.js";
import type { DemoPortfolioInput } from "../src/modules/admin/demo-portfolio.service.js";

let prepareDemoPortfolio: typeof import("../src/modules/admin/demo-portfolio.service.js").prepareDemoPortfolio;
let f: Awaited<ReturnType<typeof createApiFixture>>;
let input: DemoPortfolioInput;
let sourceProfile: string;
let originalMedia: string;
let adminHash: string;
before(
  async () => {
    f = await createApiFixture();
    ({ prepareDemoPortfolio } =
      await import("../src/modules/admin/demo-portfolio.service.js"));
    const profile = await f.db.propertyDeveloper.create({
      data: {
        userId: f.admin.id,
        city: "",
        whatsappNumber: "",
        phoneNumber: "",
        profileImageUrl: "",
        profileImagePublicId: "",
        approvalStatus: "PENDING",
      },
    });
    sourceProfile = profile.id;
    await f.db.property.update({
      where: { id: f.propertyA.id },
      data: { propertyDeveloperId: profile.id },
    });
    const media = await f.db.propertyMedia.create({
      data: {
        propertyId: f.propertyA.id,
        url: "https://res.cloudinary.com/lumavok-demo/image/upload/legacy.jpg",
        publicId: "legacy/demo",
        order: 0,
        isPrimary: true,
      },
    });
    originalMedia = media.id;
    adminHash = (
      await f.db.user.findUniqueOrThrow({ where: { id: f.admin.id } })
    ).passwordHash;
    input = {
      sourceAdminId: f.admin.id,
      email: "demo-provider@example.test",
      password: "Synthetic-demo-password-123!",
      expectedListings: 1,
      assetOrigin: "https://web.example.test",
      photos: [
        {
          category: "HOUSE",
          photoId: "1600585154340-be6161a56a0c",
          path: "/demo/property-photos/1600585154340-be6161a56a0c.webp",
        },
        {
          category: "HOUSE",
          photoId: "1570129477492-45c003edd2be",
          path: "/demo/property-photos/1570129477492-45c003edd2be.webp",
        },
        {
          category: "APARTMENT",
          photoId: "1560448204-e02f11c3d0e2",
          path: "/demo/property-photos/1560448204-e02f11c3d0e2.webp",
        },
      ],
    };
  },
  { timeout: 120000 },
);
after(async () => f?.dispose());

test("demo preparation rejects stale counts and non-provider identities without changing accounts", async () => {
  await assert.rejects(
    prepareDemoPortfolio(f.db, { ...input, expectedListings: 99 }),
    /count changed/,
  );
  await assert.rejects(
    prepareDemoPortfolio(f.db, { ...input, email: f.admin.email }),
    /distinct administrator/,
  );
  await assert.rejects(
    prepareDemoPortfolio(f.db, { ...input, email: f.client.email }),
    /non-provider/,
  );
  assert.equal(await f.db.user.count(), 4);
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id: f.propertyA.id } }))
      .propertyDeveloperId,
    sourceProfile,
  );
});
test("demo preparation validates asset origins, paths and sufficient unique category images", async () => {
  await assert.rejects(
    prepareDemoPortfolio(f.db, {
      ...input,
      assetOrigin: "http://web.example.test",
    }),
    /fixed HTTPS/,
  );
  await assert.rejects(
    prepareDemoPortfolio(f.db, {
      ...input,
      photos: [{ ...input.photos[0], path: "/../../private.webp" }],
    }),
    /Invalid bundled/,
  );
  await assert.rejects(
    prepareDemoPortfolio(f.db, {
      ...input,
      photos: [input.photos[0], input.photos[0]],
    }),
    /two unique photos/,
  );
  assert.equal(await f.db.user.count(), 4);
});
test("existing real uploads are not overwritten with demo images", async () => {
  const real = await f.db.propertyMedia.create({
    data: {
      propertyId: f.propertyA.id,
      url: "https://storage.example.test/real.webp",
      publicId: "real-upload",
      order: 1,
    },
  });
  try {
    await assert.rejects(prepareDemoPortfolio(f.db, input), /non-demo media/);
    assert.equal(
      (await f.db.propertyMedia.findUniqueOrThrow({ where: { id: real.id } }))
        .url,
      real.url,
    );
  } finally {
    await f.db.propertyMedia.delete({ where: { id: real.id } });
  }
});
test("a late audit failure rolls back the new identity, media changes and ownership transfer", async () => {
  await f.db.$executeRawUnsafe(
    "CREATE FUNCTION reject_demo_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.action='DEMO_PORTFOLIO_PREPARED' THEN RAISE EXCEPTION 'synthetic failure'; END IF; RETURN NEW; END; $$",
  );
  await f.db.$executeRawUnsafe(
    "CREATE TRIGGER reject_demo_audit BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION reject_demo_audit()",
  );
  try {
    await assert.rejects(prepareDemoPortfolio(f.db, input));
    assert.equal(await f.db.user.count(), 4);
    assert.equal(
      (
        await f.db.propertyMedia.findUniqueOrThrow({
          where: { id: originalMedia },
        })
      ).publicId,
      "legacy/demo",
    );
    assert.equal(
      await f.db.propertyMedia.count({ where: { propertyId: f.propertyA.id } }),
      1,
    );
    assert.equal(
      (await f.db.property.findUniqueOrThrow({ where: { id: f.propertyA.id } }))
        .propertyDeveloperId,
      sourceProfile,
    );
  } finally {
    await f.db.$executeRawUnsafe(
      "DROP TRIGGER reject_demo_audit ON audit_event",
    );
    await f.db.$executeRawUnsafe("DROP FUNCTION reject_demo_audit()");
  }
});
test("the pending developer owns the portfolio with two labelled images while the administrator and unrelated owner survive", async () => {
  const before = await f.db.property.findUniqueOrThrow({
    where: { id: f.propertyA.id },
  });
  const result = await prepareDemoPortfolio(f.db, input);
  assert.equal(result.listings, 1);
  assert.equal(result.media, 2);
  assert.equal(result.addedMedia, 1);
  assert.equal(result.approvalStatus, "PENDING");
  assert.equal(await f.db.user.count(), 5);
  const admin = await f.db.user.findUniqueOrThrow({
    where: { id: f.admin.id },
  });
  assert.equal(admin.role, "ADMIN");
  assert.equal(admin.passwordHash, adminHash);
  const user = await f.db.user.findUniqueOrThrow({
    where: { email: input.email },
    include: { developerProfile: true },
  });
  assert.equal(user.role, "PROPERTY_DEVELOPER");
  assert.equal(user.developerProfile!.isVerified, false);
  assert.equal(user.developerProfile!.contactConsent, false);
  const after = await f.db.property.findUniqueOrThrow({
    where: { id: f.propertyA.id },
  });
  const content = ({
    propertyDeveloperId: _,
    updatedAt: __,
    ...data
  }: typeof before) => data;
  assert.deepEqual(content(after), content(before));
  assert.equal(after.propertyDeveloperId, user.developerProfile!.id);
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id: f.propertyB.id } }))
      .propertyDeveloperId,
    f.b.profile.id,
  );
  const media = await f.db.propertyMedia.findMany({
    where: { propertyId: after.id },
    orderBy: { order: "asc" },
  });
  assert.equal(media[0].id, originalMedia);
  assert.equal(new Set(media.map((m) => m.url)).size, 2);
  assert.equal(media.filter((m) => m.isPrimary).length, 1);
  assert(
    media.every(
      (m) =>
        m.url.startsWith(input.assetOrigin + "/demo/property-photos/") &&
        m.altText?.includes("Illustrative demo"),
    ),
  );
  const session = envelope(sessionSchema).parse(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email: input.email, password: input.password },
      })
    ).body,
  ).data;
  const own = await f.request("/developers/me/listings", {
    token: session.accessToken,
  });
  assert.equal(own.status, 200);
  assert.equal(
    (
      await f.request("/developers/me/listings/" + f.propertyB.id, {
        token: session.accessToken,
      })
    ).status,
    404,
  );
  assert.equal(
    (await f.request("/admin/portfolio", { token: session.accessToken }))
      .status,
    403,
  );
  assert.equal(
    await f.db.property.count({
      where: { id: after.id, developer: { approvalStatus: "APPROVED" } },
    }),
    0,
  );
});
test("a repeated preparation preserves media identities and invalidates the developer session", async () => {
  const login = envelope(sessionSchema).parse(
    (
      await f.request("/auth/login", {
        method: "POST",
        body: { email: input.email, password: input.password },
      })
    ).body,
  ).data;
  const ids = (
    await f.db.propertyMedia.findMany({
      where: { propertyId: f.propertyA.id },
      orderBy: { id: "asc" },
    })
  ).map((m) => m.id);
  const repeated = await prepareDemoPortfolio(f.db, input);
  assert.equal(repeated.addedMedia, 0);
  assert.equal(await f.db.user.count(), 5);
  assert.deepEqual(
    (
      await f.db.propertyMedia.findMany({
        where: { propertyId: f.propertyA.id },
        orderBy: { id: "asc" },
      })
    ).map((m) => m.id),
    ids,
  );
  assert.equal(
    (await f.request("/developers/me/listings", { token: login.accessToken }))
      .status,
    401,
  );
});
