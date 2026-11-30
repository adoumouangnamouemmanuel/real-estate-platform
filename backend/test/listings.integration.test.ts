import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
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
async function upload(token = f.sessionA.accessToken, bytes?: Buffer) {
  const image =
    bytes ??
    (await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#ffffff" },
    })
      .png()
      .toBuffer());
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(image)], { type: "image/png" }),
    "photo.png",
  );
  form.append("folder", "listings");
  return f.request("/uploads/file", { method: "POST", token, form });
}
const uploadSchema = z.object({ url: z.string(), publicId: z.string() });
test("listing prices preserve minor units and reject amounts that the database would round", async () => {
  for (const price of [1.001, 1.00001, 0.30000000000000004]) {
    assert.equal(
      (
        await f.request("/developers/me/listings", {
          method: "POST",
          token: f.sessionA.accessToken,
          body: { title: "Precision check", price },
        })
      ).status,
      400,
    );
  }
  const created = await f.request("/developers/me/listings", {
    method: "POST",
    token: f.sessionA.accessToken,
    body: { title: "Exact price", price: 1500.99 },
  });
  assert.equal(created.status, 201);
  const id = envelope(idSchema).parse(created.body).data.id;
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id } })).price.toFixed(2),
    "1500.99",
  );
});
test("draft, suspended, sold, reserved, deleted, and unknown-currency listings are inaccessible through every public path", async () => {
  for (const status of ["DRAFT", "SUSPENDED", "SOLD", "RESERVED"] as const) {
    const row = await f.property(undefined, { status });
    for (const route of [
      `/properties/${row.slug}`,
      `/properties/${row.id}`,
      `/properties/${row.id}/related`,
    ])
      assert.equal((await f.request(route)).status, 404);
    assert.equal(
      (
        await f.request(`/favorites/${row.id}`, {
          method: "PUT",
          token: f.clientSession.accessToken,
          body: { saved: true },
        })
      ).status,
      404,
    );
  }
  const deleted = await f.property(undefined, { deletedAt: new Date() }),
    unknown = await f.property(undefined, { currency: null });
  assert.equal((await f.request(`/properties/${deleted.slug}`)).status, 404);
  assert.equal((await f.request(`/properties/${unknown.slug}`)).status, 404);
});

test("uploads decode/re-encode actual image bytes and reject spoofed files, folders, and cross-owner deletion", async () => {
  const result = await upload();
  assert.equal(result.status, 201);
  const saved = envelope(uploadSchema).parse(result.body).data;
  assert.match(saved.publicId, /^[a-f0-9-]{36}\.webp$/);
  const media = await fetch(
    f.url.replace("/api/v1", "") + `/uploads/${saved.publicId}`,
  );
  assert.equal(media.status, 200);
  assert.equal(
    media.headers.get("cross-origin-resource-policy"),
    "cross-origin",
  );
  assert.equal(media.headers.get("content-type"), "image/webp");
  assert((await media.arrayBuffer()).byteLength > 0);
  assert.equal(
    (await upload(f.sessionA.accessToken, Buffer.from("not an image"))).status,
    400,
  );
  assert.equal(
    (
      await f.request(`/uploads/${saved.publicId}`, {
        method: "DELETE",
        token: f.sessionB.accessToken,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await f.request(`/uploads/${saved.publicId}`, {
        method: "DELETE",
        token: f.sessionA.accessToken,
      })
    ).status,
    200,
  );
  const form = new FormData();
  form.append(
    "file",
    new Blob(
      [
        new Uint8Array(
          await sharp({
            create: { width: 1, height: 1, channels: 3, background: "white" },
          })
            .png()
            .toBuffer(),
        ),
      ],
      { type: "image/png" },
    ),
    "../escape.png",
  );
  form.append("folder", "../../outside");
  assert.equal(
    (
      await f.request("/uploads/file", {
        method: "POST",
        token: f.sessionA.accessToken,
        form,
      })
    ).status,
    400,
  );
});

test("complete editor publication persists currency, terms, district, amenities and owned images", async () => {
  const image = envelope(uploadSchema).parse((await upload()).body).data;
  const feature = await f.db.feature.create({
    data: {
      featureName: "Test parking",
      propertyCategories: ["house"],
      iconName: "Car",
    },
  });
  const district = await f.db.district.create({
    data: { name: "Test district", cityId: f.city.id },
  });
  const draft = await f.request("/developers/me/listings", {
    method: "POST",
    token: f.sessionA.accessToken,
    body: {
      title: "Complete publication",
      description: "A complete synthetic listing",
      address: "Test address",
      city: "Accra",
      district: district.name,
      category: "house",
      listingType: "RENT",
      price: 1500,
      currency: "GHS",
      rentPeriod: "MONTH",
      feesDescription: "No additional fees",
      amenities: [feature.featureName],
      media: [{ ...image, order: 0 }],
    },
  });
  assert.equal(draft.status, 201);
  const id = envelope(idSchema).parse(draft.body).data.id;
  const published = await f.request(`/developers/me/listings/${id}/status`, {
    method: "PATCH",
    token: f.sessionA.accessToken,
    body: { status: "ACTIVE" },
  });
  assert.equal(published.status, 200);
  const row = await f.db.property.findUniqueOrThrow({ where: { id } });
  assert.equal(row.currency, "GHS");
  assert.equal(row.rentPeriod, "MONTH");
  assert.equal(row.districtId, district.id);
  assert(row.publishedAt);
  const detail = await f.request(`/properties/${row.slug}`);
  assert.equal(detail.status, 200);
  const data = envelope(
    z.object({
      category: z.literal("house"),
      amenities: z.array(z.string()),
      currency: z.literal("GHS"),
    }),
  ).parse(detail.body).data;
  assert(data.amenities.includes(feature.featureName));
  assert.equal(
    (
      await f.request(`/uploads/${image.publicId}`, {
        method: "DELETE",
        token: f.sessionA.accessToken,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await f.request(`/developers/me/listings/${id}`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { description: "" },
      })
    ).status,
    400,
  );
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id } })).description,
    "A complete synthetic listing",
  );
  assert.equal(
    (
      await f.request(`/developers/me/listings/${id}`, {
        method: "PATCH",
        token: f.sessionB.accessToken,
        body: { title: "Unauthorized" },
      })
    ).status,
    404,
  );
});

test("publication refuses missing price/currency/terms/media, invalid enums, ownership assignment, and excessive collections", async () => {
  for (const body of [
    { price: -1 },
    { price: 1.001 },
    { category: "spaceship" },
    { propertyDeveloperId: f.b.profile.id },
    { status: "ACTIVE" },
    { currency: "XXX" },
    { media: Array(26).fill({ url: "/x", publicId: "bad", order: 0 }) },
  ])
    assert.equal(
      (
        await f.request("/developers/me/listings", {
          method: "POST",
          token: f.sessionA.accessToken,
          body,
        })
      ).status,
      400,
    );
  const otherImage = envelope(uploadSchema).parse(
    (await upload(f.sessionB.accessToken)).body,
  ).data;
  assert.equal(
    (
      await f.request("/developers/me/listings", {
        method: "POST",
        token: f.sessionA.accessToken,
        body: { media: [{ ...otherImage, order: 0 }] },
      })
    ).status,
    403,
  );
  const result = await f.request("/developers/me/listings", {
    method: "POST",
    token: f.sessionA.accessToken,
    body: { title: "Incomplete" },
  });
  const id = envelope(idSchema).parse(result.body).data.id;
  assert.equal(
    (
      await f.request(`/developers/me/listings/${id}/status`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { status: "ACTIVE" },
      })
    ).status,
    400,
  );
});

test("idempotent concurrent favorite writes keep membership and count consistent", async () => {
  const row = await f.property();
  const add = () =>
    f.request(`/favorites/${row.id}`, {
      method: "PUT",
      token: f.clientSession.accessToken,
      body: { saved: true },
    });
  const responses = await Promise.all(Array.from({ length: 8 }, add));
  assert(responses.every((r) => r.status === 200));
  assert.equal(
    await f.db.propertyFavorite.count({ where: { propertyId: row.id } }),
    1,
  );
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id: row.id } }))
      .favoriteCount,
    1,
  );
  const remove = () =>
    f.request(`/favorites/${row.id}`, {
      method: "PUT",
      token: f.clientSession.accessToken,
      body: { saved: false },
    });
  assert(
    (await Promise.all(Array.from({ length: 8 }, remove))).every(
      (r) => r.status === 200,
    ),
  );
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id: row.id } }))
      .favoriteCount,
    0,
  );
});

test("WhatsApp links address only the consenting provider of an available property", async () => {
  const response = await f.request(
    `/properties/${f.propertyA.id}/whatsapp-link`,
  );
  assert.equal(response.status, 200);
  const data = envelope(z.object({ deeplink: z.string() })).parse(
    response.body,
  ).data;
  assert.match(data.deeplink, /^https:\/\/wa\.me\/233200000000\?/);
  assert(decodeURIComponent(data.deeplink).includes(f.propertyA.title));
  assert.equal(
    new URL(data.deeplink).searchParams.get("text")?.split("\n\n").at(-1),
    `http://localhost:3000/properties/${f.propertyA.slug}`,
  );
  const french = await fetch(
    `${f.url}/properties/${f.propertyA.id}/whatsapp-link`,
    { headers: { "Accept-Language": "fr" } },
  );
  const frenchLink = envelope(z.object({ deeplink: z.string() })).parse(
    await french.json(),
  ).data.deeplink;
  assert(new URL(frenchLink).searchParams.get("text")?.startsWith("Bonjour"));
  assert(
    new URL(frenchLink).searchParams
      .get("text")
      ?.includes(`/properties/${f.propertyA.slug}`),
  );
  const provider = await f.db.propertyDeveloper.create({
    data: {
      userId: (
        await f.db.user.create({
          data: {
            email: `no-contact-${randomUUID()}@example.test`,
            passwordHash: "unused",
            role: "PROPERTY_DEVELOPER",
          },
        })
      ).id,
      city: "Accra",
      phoneNumber: "+233200000000",
      whatsappNumber: "+233200000000",
      profileImageUrl: "",
      profileImagePublicId: "",
      contactConsent: false,
    },
  });
  assert.equal(
    (await f.request(`/developers/${provider.id}/whatsapp-link`)).status,
    404,
  );
});
