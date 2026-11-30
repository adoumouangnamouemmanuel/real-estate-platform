import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { z } from "zod";
import { createApiFixture, envelope } from "./support/api-fixture.js";
import { seedLocations } from "../../database/full-database-design/seeds/locations.seed.js";

let f: Awaited<ReturnType<typeof createApiFixture>>;
before(async () => {
  f = await createApiFixture();
  await seedLocations(f.db);
});
after(async () => {
  await f?.dispose();
});
const listing = z.object({
  id: z.string(),
  slug: z.string(),
  city: z.string(),
  district: z.string().optional(),
  region: z.string(),
  countryCode: z.string().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});

test("country location seeds are idempotent and include the Burkina pilot without deleting existing places", async () => {
  const counts = [await f.db.city.count(), await f.db.district.count()];
  await seedLocations(f.db);
  assert.deepEqual(
    [await f.db.city.count(), await f.db.district.count()],
    counts,
  );
  const cities = z
    .object({
      data: z.array(
        z.object({
          name: z.string(),
          countryCode: z.string().nullable(),
          districts: z.array(z.object({ name: z.string() })),
        }),
      ),
    })
    .parse((await f.request("/locations")).body).data;
  assert(
    cities.some(
      (c) =>
        c.name === "Ouagadougou" &&
        c.countryCode === "BF" &&
        c.districts.some((d) => d.name === "Ouaga 2000"),
    ),
  );
  assert(cities.some((c) => c.name === "Koudougou" && c.countryCode === "BF"));
  assert(cities.some((c) => c.name === "Accra" && c.countryCode === "GH"));
  assert(cities.some((c) => c.name === "Douala" && c.countryCode === "CM"));
});

test("custom cities, sectors and rich specifications survive draft editing, publication and public search", async () => {
  const created = await f.request("/developers/me/listings", {
    method: "POST",
    token: f.sessionA.accessToken,
    body: {
      title: "A complete pilot listing",
      description: "A spacious family home. ".repeat(150),
      countryCode: "BF",
      city: "Saaba",
      district: "Secteur 3",
      region: "Kadiogo",
      address: "Near the school",
      category: "house",
      listingType: "RENT",
      price: 150000,
      currency: "XOF",
      rentPeriod: "MONTH",
      feesDescription: "Two months deposit; no additional fees",
      details: {
        furnishing: "FURNISHED",
        livingRooms: 2,
        waterSupply: "BOREHOLE",
        electricity: "SOLAR",
        minimumLeaseMonths: 12,
        depositMonths: 2,
        additional: [{ label: "Courtyard", value: "250 m²" }],
      },
    },
  });
  assert.equal(created.status, 201);
  const item = envelope(listing).parse(created.body).data;
  const row = await f.db.property.findUniqueOrThrow({ where: { id: item.id } });
  assert.equal(row.cityId, null);
  assert.equal(row.cityText, "Saaba");
  assert.equal(row.districtText, "Secteur 3");
  assert.equal(row.region, "Kadiogo");
  await f.db.propertyMedia.create({
    data: {
      propertyId: row.id,
      url: "https://example.test/synthetic.webp",
      publicId: "synthetic-pilot-photo",
      order: 0,
    },
  });
  assert.equal(
    (
      await f.request(`/developers/me/listings/${row.id}/status`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { status: "ACTIVE" },
      })
    ).status,
    200,
  );
  const detail = envelope(listing).parse(
    (await f.request(`/properties/${row.slug}`)).body,
  ).data;
  assert.equal(detail.city, "Saaba");
  assert.equal(detail.district, "Secteur 3");
  assert.equal(detail.region, "Kadiogo");
  assert.equal(detail.details?.furnishing, "FURNISHED");
  for (const query of ["city=Saaba", "q=Secteur%203", "q=Saaba"]) {
    const found = envelope(z.object({ items: z.array(listing) })).parse(
      (await f.request(`/properties?${query}`)).body,
    ).data.items;
    assert(found.some((p) => p.id === item.id));
  }
  const edit = envelope(listing).parse(
    (
      await f.request(`/developers/me/listings/${row.id}`, {
        token: f.sessionA.accessToken,
      })
    ).body,
  ).data;
  assert.deepEqual(edit.details, detail.details);
  assert.equal(
    (
      await f.request(`/developers/me/listings/${row.id}`, {
        method: "PATCH",
        token: f.sessionB.accessToken,
        body: { details: { condition: "NEW" } },
      })
    ).status,
    404,
  );
});

test("known cities retain normalized links and a contradictory country is rejected atomically", async () => {
  const created = await f.request("/developers/me/listings", {
    method: "POST",
    token: f.sessionA.accessToken,
    body: {
      title: "Known place",
      countryCode: "BF",
      city: "Ouagadougou",
      district: "Ouaga 2000",
      currency: "XOF",
    },
  });
  assert.equal(created.status, 201);
  const item = envelope(listing).parse(created.body).data;
  assert(
    (await f.db.property.findUniqueOrThrow({ where: { id: item.id } })).cityId,
  );
  const invalid = await f.request(`/developers/me/listings/${item.id}`, {
    method: "PATCH",
    token: f.sessionA.accessToken,
    body: { title: "Should roll back", countryCode: "GH", city: "Ouagadougou" },
  });
  assert.equal(invalid.status, 400);
  assert.equal(
    (await f.db.property.findUniqueOrThrow({ where: { id: item.id } })).title,
    "Known place",
  );
  assert.equal(
    (
      await f.request(`/developers/me/listings/${item.id}`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { countryCode: "GH" },
      })
    ).status,
    400,
  );
  const legacy = await f.property(undefined, {
    status: "DRAFT",
    countryCode: null,
  });
  assert.equal(
    (
      await f.request(`/developers/me/listings/${legacy.id}`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { countryCode: "BF" },
      })
    ).status,
    400,
  );
});

test("only pilot currencies and bounded whitelisted details are accepted", async () => {
  for (const body of [
    { currency: "USD" },
    { countryCode: "ZZ" },
    { details: { role: "ADMIN" } },
    { details: { depositMonths: 99 } },
    {
      details: {
        additional: Array.from({ length: 13 }, () => ({
          label: "a",
          value: "b",
        })),
      },
    },
    { description: "x".repeat(10001) },
    { city: "x".repeat(101) },
  ]) {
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
  }
  for (const currency of ["XOF", "XAF", "GHS"])
    assert.equal(
      (
        await f.request("/developers/me/listings", {
          method: "POST",
          token: f.sessionA.accessToken,
          body: { currency },
        })
      ).status,
      201,
    );
});

test("partially entered extra details can save as drafts but cannot be published", async () => {
  const row = await f.property(undefined, {
    status: "DRAFT",
    details: { additional: [{ label: "Height", value: "" }] },
  });
  await f.db.propertyMedia.create({
    data: {
      propertyId: row.id,
      url: "https://example.test/synthetic.webp",
      publicId: "synthetic-incomplete-photo",
      order: 0,
    },
  });
  assert.equal(
    (
      await f.request(`/developers/me/listings/${row.id}/status`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { status: "ACTIVE" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.request(`/developers/me/listings/${row.id}`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { details: {} },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await f.request(`/developers/me/listings/${row.id}/status`, {
        method: "PATCH",
        token: f.sessionA.accessToken,
        body: { status: "ACTIVE" },
      })
    ).status,
    200,
  );
});

test("optional measurements can be removed without silently retaining their old values", async () => {
  const row = await f.property(undefined, {
    status: "DRAFT",
    bedrooms: 13,
    bathrooms: 4,
    yearBuilt: 2020,
    buildingSizeSqM: 400,
  });
  const response = await f.request(`/developers/me/listings/${row.id}`, {
    method: "PATCH",
    token: f.sessionA.accessToken,
    body: {
      bedrooms: null,
      bathrooms: null,
      yearBuilt: null,
      buildingSizeSqm: null,
    },
  });
  assert.equal(response.status, 200);
  const updated = await f.db.property.findUniqueOrThrow({
    where: { id: row.id },
  });
  assert.equal(updated.bedrooms, null);
  assert.equal(updated.bathrooms, null);
  assert.equal(updated.yearBuilt, null);
  assert.equal(updated.buildingSizeSqM, null);
});
