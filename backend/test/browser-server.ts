import { createApiFixture } from "./support/api-fixture.js";
process.env.TEST_RATE_LIMIT_FACTOR = "20";
const fixture = await createApiFixture(4000);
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
