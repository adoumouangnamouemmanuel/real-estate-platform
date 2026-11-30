import { readFile } from "node:fs/promises";
import { z } from "zod";
import { createApiFixture } from "./support/api-fixture.js";
process.env.TEST_RATE_LIMIT_FACTOR = "20";
const fixture = await createApiFixture(4000);
// Browser-only listings cover the real catalogue layout without touching production.
const manifest = z
  .object({
    assets: z.array(
      z.object({ category: z.string(), path: z.string(), photoId: z.string() }),
    ),
  })
  .parse(
    JSON.parse(
      await readFile(
        new URL(
          "../../frontend/public/demo/property-photos/manifest.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );
const properties = [fixture.propertyA, fixture.propertyB];
for (const [index, category] of (
  ["APARTMENT", "HOUSE", "LAND", "COMMERCIAL", "OFFICE", "APARTMENT"] as const
).entries()) {
  properties.push(
    await fixture.property(fixture.a.profile.id, {
      category,
      title: `Synthetic ${category.toLowerCase()} ${index + 1}`,
      price: (index % 2
        ? 180000 + index * 45000
        : 1800 + index * 500
      ).toString(),
      listingType: index % 2 ? "SALE" : "RENT",
      rentPeriod: index % 2 ? null : "MONTH",
      bedrooms: category === "APARTMENT" || category === "HOUSE" ? 3 : null,
      bathrooms: category === "APARTMENT" || category === "HOUSE" ? 2 : null,
      buildingSizeSqM: category === "LAND" ? null : 120,
      landSizeSqM: category === "LAND" ? 600 : null,
    }),
  );
}
for (const [index, property] of properties.entries()) {
  const photos = manifest.assets
    .filter((asset) => asset.category === property.category.toLowerCase())
    .slice(0, index === 1 ? 5 : 2);
  await fixture.db.propertyMedia.createMany({
    data: photos.map((asset, order) => ({
      propertyId: property.id,
      url: asset.path,
      publicId: `demo/browser/${asset.photoId}`,
      order,
      isPrimary: order === 0,
    })),
  });
}
const { seedLocations } =
  await import("../../database/full-database-design/seeds/locations.seed.js");
const { seedFeatures } =
  await import("../../database/full-database-design/seeds/features.seed.js");
await seedLocations(fixture.db);
await seedFeatures(fixture.db);
const { deliverPendingMail } =
  await import("../src/modules/mail/mail.service.js");
const timer = setInterval(
  () =>
    void deliverPendingMail().catch(() =>
      console.error("Test mail worker failed"),
    ),
  500,
);
console.log("Isolated browser API ready on port 4000");
async function stop() {
  clearInterval(timer);
  await fixture.dispose();
  process.exit(0);
}
process.on("SIGTERM", () => void stop());
process.on("SIGINT", () => void stop());
