import {
  createTestDatabase,
  runPrisma,
  schemaFile,
} from "./support/database.js";

const database = await createTestDatabase("migrations");
try {
  const status = runPrisma(
    [
      "migrate",
      "diff",
      "--from-url",
      database.url,
      "--to-schema-datamodel",
      schemaFile,
      "--exit-code",
    ],
    database.url,
  );
  if (status === 2) {
    console.error(
      "MIGRATION_DRIFT: checked-in migrations do not reproduce schema.prisma. See docs/API_INTEGRATION_BASELINE.md.",
    );
  }
  process.exitCode = status;
} finally {
  await database.dispose();
}
