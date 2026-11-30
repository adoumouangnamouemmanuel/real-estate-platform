import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { spawnSync } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createTestDatabase,
  runPrisma,
  schemaFile,
} from "./support/database.js";
let database: Awaited<ReturnType<typeof createTestDatabase>>, directory: string;
const createdRoles: string[] = [];
const legacy = fileURLToPath(
  new URL("./fixtures/supabase-august.prisma", import.meta.url),
);
const reconcile = fileURLToPath(
  new URL(
    "../../database/full-database-design/reconciliation/supabase-launch.sql",
    import.meta.url,
  ),
);
before(
  async () => {
    database = await createTestDatabase("empty");
    directory = await mkdtemp(
      path.join(tmpdir(), "lumavok-schema-reconciliation-"),
    );
    const generated = spawnSync(
      process.execPath,
      [
        fileURLToPath(
          new URL("../node_modules/prisma/build/index.js", import.meta.url),
        ),
        "migrate",
        "diff",
        "--from-empty",
        "--to-schema-datamodel",
        legacy,
        "--script",
      ],
      {
        encoding: "utf8",
        timeout: 60000,
        env: {
          ...process.env,
          DATABASE_URL: database.url,
          DIRECT_URL: database.url,
        },
      },
    );
    assert.equal(generated.status, 0);
    const file = path.join(directory, "legacy.sql");
    await writeFile(file, generated.stdout);
    assert.equal(
      runPrisma(
        ["db", "execute", "--url", database.url, "--file", file],
        database.url,
      ),
      0,
    );
    const db = database.client;
    await db.$executeRaw`INSERT INTO "user" (id,email,password_hash,role,full_name) VALUES ('aug-user','aug@example.test','synthetic','PROPERTY_DEVELOPER','Original full name')`;
    await db.$executeRaw`INSERT INTO property_developer (id,user_id,whatsapp_number,phone_number,profile_image_url,profile_image_public_id,city,updated_at) VALUES ('aug-provider','aug-user','','','','','Accra',CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO notification (id,property_developer_id,type,title,message,status) VALUES ('aug-read','aug-provider','SYSTEM','Read title','Read body','READ'),('aug-archived','aug-provider','SYSTEM','Archived title','Archived body','ARCHIVED')`;
    assert.equal(
      runPrisma(
        [
          "migrate",
          "resolve",
          "--applied",
          "20260629000000_init",
          "--schema",
          schemaFile,
        ],
        database.url,
      ),
      0,
    );
    await db.$executeRaw`INSERT INTO _prisma_migrations(id,checksum,finished_at,migration_name,started_at,applied_steps_count) VALUES ('aug-history','synthetic-historical-checksum',CURRENT_TIMESTAMP,'20260831000002_add_tables_and_columns',CURRENT_TIMESTAMP,1)`;
    assert.equal(
      runPrisma(
        ["db", "execute", "--url", database.url, "--file", reconcile],
        database.url,
      ),
      0,
    );
  },
  { timeout: 120000 },
);
after(async () => {
  if (database) {
    await database.dispose();
    for (const role of createdRoles) {
      const { PrismaClient } = await import("@prisma/client");
      const cleanup = new PrismaClient({
        datasources: { db: { url: database.url } },
      });
      try {
        await cleanup.$executeRawUnsafe(`DROP ROLE "${role}"`);
      } finally {
        await cleanup.$disconnect();
      }
    }
  }
  if (directory) {
    assert(
      path
        .resolve(directory)
        .startsWith(
          path.resolve(tmpdir()) + path.sep + "lumavok-schema-reconciliation-",
        ),
    );
    await rm(directory, { recursive: true, force: true });
  }
});
test("alternate Supabase upgrade preserves authoritative READ and ARCHIVED states and existing identity", async () => {
  assert.equal(
    (
      await database.client.user.findUniqueOrThrow({
        where: { id: "aug-user" },
        select: { fullName: true },
      })
    ).fullName,
    "Original full name",
  );
  const rows = await database.client.notification.findMany({
    orderBy: { id: "asc" },
  });
  assert.equal(rows.length, 2);
  assert(rows.every((row) => row.isRead));
  assert(
    rows.some(
      (row) => row.status === "ARCHIVED" && row.message === "Archived body",
    ),
  );
});
test("historical launch state can be recorded before later forward migrations without deleting history", async () => {
  assert.equal(
    runPrisma(
      [
        "migrate",
        "resolve",
        "--applied",
        "20261129000000_launch_foundation",
        "--schema",
        schemaFile,
      ],
      database.url,
    ),
    0,
  );
  const history = await database.client.$queryRaw<
    Array<{ checksum: string }>
  >`SELECT checksum FROM _prisma_migrations WHERE id='aug-history'`;
  assert.equal(history[0].checksum, "synthetic-historical-checksum");
});
test("Supabase browser roles lose direct access to server-owned tables while the owner remains usable", async () => {
  for (const role of ["anon", "authenticated"]) {
    const found = await database.client.$queryRaw<
      Array<{ rolname: string }>
    >`SELECT rolname FROM pg_roles WHERE rolname=${role}`;
    if (!found.length) {
      await database.client.$executeRawUnsafe(`CREATE ROLE "${role}"`);
      createdRoles.push(role);
    }
  }
  const schema = new URL(database.url).searchParams.get("schema")!;
  for (const role of ["anon", "authenticated"]) {
    await database.client.$executeRawUnsafe(
      `GRANT USAGE ON SCHEMA "${schema}" TO "${role}"`,
    );
    await database.client.$executeRawUnsafe(
      `GRANT SELECT ON "user" TO "${role}"`,
    );
  }
  assert.equal(
    runPrisma(["migrate", "deploy", "--schema", schemaFile], database.url),
    0,
  );
  for (const role of ["anon", "authenticated"]) {
    const result = await database.client.$queryRaw<
      Array<{ allowed: boolean }>
    >`SELECT has_table_privilege(${role},${schema + ".user"},'SELECT') AS allowed`;
    assert.equal(result[0].allowed, false);
  }
  assert.equal(await database.client.user.count(), 1);
  assert.equal(
    runPrisma(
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
    ),
    0,
  );
  const state = await database.client.$queryRaw<
    Array<{ enabled: boolean }>
  >`SELECT c.relrowsecurity AS enabled FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname=${schema} AND c.relname='mail_outbox'`;
  assert.equal(state[0].enabled, true);
});
