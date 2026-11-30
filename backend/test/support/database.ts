import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const backendDirectory = fileURLToPath(new URL("../../", import.meta.url));
const prismaCli = fileURLToPath(
  new URL("../../node_modules/prisma/build/index.js", import.meta.url),
);
const schemaFile = fileURLToPath(
  new URL(
    "../../../database/full-database-design/schema.prisma",
    import.meta.url,
  ),
);

/** Never fall back to DATABASE_URL or load a workspace .env for test targeting. */
export function validateTestDatabaseUrl(value: string | undefined): URL {
  if (!value)
    throw new Error(
      "Set TEST_DATABASE_URL to a disposable local PostgreSQL database ending in _test.",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("TEST_DATABASE_URL must be a valid PostgreSQL URL.");
  }
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !/^\/[a-z][a-z0-9_]*_test$/.test(url.pathname) ||
    [...url.searchParams.keys()].some((key) => key !== "schema") ||
    url.hash
  ) {
    throw new Error(
      "Tests require loopback PostgreSQL, a database ending in _test, and no connection overrides.",
    );
  }
  return url;
}

// Fail closed if application modules are imported before a fixture initializes.
// An eager Prisma constructor must never capture production .env credentials.
if (process.env.TEST_DATABASE_URL) {
  const guarded = validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
  guarded.searchParams.set("schema", `lumavok_uninitialized_${process.pid}`);
  process.env.DATABASE_URL = guarded.toString();
  process.env.DIRECT_URL = guarded.toString();
}

export function runPrisma(args: string[], databaseUrl: string): number {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    cwd: backendDirectory,
    env: { ...process.env, DATABASE_URL: databaseUrl, DIRECT_URL: databaseUrl },
    encoding: "utf8",
    timeout: 120_000,
  });
  // Prisma normally prints the database target; redact the connection string if an error includes it.
  for (const output of [result.stdout, result.stderr]) {
    if (output)
      process.stdout.write(output.split(databaseUrl).join("[test database]"));
  }
  if (result.error)
    throw new Error(`Prisma subprocess failed: ${result.error.message}`);
  return result.status ?? 1;
}

export async function createTestDatabase(
  mode: "schema" | "migrations" | "empty",
) {
  const target = validateTestDatabaseUrl(process.env.TEST_DATABASE_URL);
  const schema = `lumavok_test_${randomUUID().replaceAll("-", "")}`;
  target.searchParams.set("schema", schema);
  const url = target.toString();
  const { PrismaClient } = await import("@prisma/client");
  const client = new PrismaClient({ datasources: { db: { url } } });
  let created = false;
  const dispose = async () => {
    try {
      if (created) {
        // The identifier is generated here, never supplied by the caller. Only this run's schema is dropped.
        await client.$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
        created = false;
      }
    } finally {
      await client.$disconnect();
    }
  };
  try {
    await client.$executeRawUnsafe(`CREATE SCHEMA "${schema}"`);
    created = true;
    const args =
      mode === "schema"
        ? ["migrate", "deploy", "--schema", schemaFile]
        : ["migrate", "deploy", "--schema", schemaFile];
    if (mode !== "empty" && runPrisma(args, url) !== 0)
      throw new Error(`Test database setup failed (${mode}).`);
    return { client, url, dispose };
  } catch (error) {
    await dispose();
    throw error;
  }
}

export { schemaFile };
