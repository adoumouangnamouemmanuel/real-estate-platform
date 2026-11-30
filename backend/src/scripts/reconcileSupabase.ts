import "dotenv/config";
import { readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { prisma } from "../config/prisma.js";

const schema = fileURLToPath(
  new URL(
    "../../../database/full-database-design/schema.prisma",
    import.meta.url,
  ),
);
const legacy = fileURLToPath(
  new URL("../../test/fixtures/supabase-august.prisma", import.meta.url),
);
const sql = fileURLToPath(
  new URL(
    "../../../database/full-database-design/reconciliation/supabase-launch.sql",
    import.meta.url,
  ),
);
const cli = fileURLToPath(
  new URL("../../node_modules/prisma/build/index.js", import.meta.url),
);
function command(args: string[], url: string, allowDifference = false) {
  const result = spawnSync(process.execPath, [cli, ...args], {
    cwd: fileURLToPath(new URL("../../../", import.meta.url)),
    encoding: "utf8",
    timeout: 120000,
    env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
  });
  if (result.status !== 0 && !(allowDifference && result.status === 2)) {
    const password = decodeURIComponent(new URL(url).password);
    const detail = (result.stderr || result.stdout || "")
      .replaceAll(url, "[database]")
      .replaceAll(password, "[redacted]")
      .replace(/postgres(?:ql)?:\/\/\S+/g, "[database]")
      .slice(0, 800);
    console.error(
      JSON.stringify({
        event: "reconciliation_command_failed",
        operation: args.slice(0, 2).join(" "),
        exitCode: result.status,
        prismaCode: result.stderr?.match(/\bP\d{4}\b/)?.[0],
        detail,
      }),
    );
    throw new Error("Reconciliation subprocess failed; details suppressed");
  }
  return result.status;
}
async function main() {
  const input = z
    .object({
      DIRECT_URL: z.url(),
      DATABASE_URL: z.url(),
      RECONCILE_PROJECT: z.string().min(1),
      RECONCILE_BACKUP: z.string().min(1),
      RECONCILE_BACKUP_SHA256: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .parse(process.env);
  const direct = new URL(input.DIRECT_URL),
    runtime = new URL(input.DATABASE_URL);
  if (
    direct.username !== runtime.username ||
    direct.hostname !== runtime.hostname ||
    direct.pathname !== runtime.pathname
  )
    throw new Error("Database targets differ");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(direct.hostname) &&
    (!direct.hostname.endsWith(".pooler.supabase.com") ||
      decodeURIComponent(direct.username) !==
        `postgres.${input.RECONCILE_PROJECT}`)
  )
    throw new Error("Project target mismatch");
  if (
    !(await stat(input.RECONCILE_BACKUP)).isFile() ||
    createHash("sha256")
      .update(await readFile(input.RECONCILE_BACKUP))
      .digest("hex") !== input.RECONCILE_BACKUP_SHA256
  )
    throw new Error("Backup verification failed");
  const history = await prisma.$queryRaw<
    Array<{
      migration_name: string;
      checksum: string;
      finished_at: Date | null;
      rolled_back_at: Date | null;
    }>
  >`SELECT migration_name,checksum,finished_at,rolled_back_at FROM _prisma_migrations`;
  if (history.some((row) => !row.finished_at && !row.rolled_back_at))
    throw new Error("Unresolved failed migration exists");
  const initial = await readFile(
    fileURLToPath(
      new URL(
        "../../../database/full-database-design/migrations/20260629000000_init/migration.sql",
        import.meta.url,
      ),
    ),
    "utf8",
  );
  const checksum = createHash("sha256")
    .update(initial.replaceAll("\r\n", "\n"))
    .digest("hex");
  if (
    !history.some(
      (row) =>
        row.migration_name === "20260629000000_init" &&
        row.finished_at &&
        row.checksum === checksum,
    )
  )
    throw new Error("Initial migration checksum differs");
  const canonical = command(
    [
      "migrate",
      "diff",
      "--from-schema-datasource",
      schema,
      "--to-schema-datamodel",
      schema,
      "--exit-code",
    ],
    input.DIRECT_URL,
    true,
  );
  if (
    canonical !== 0 &&
    command(
      [
        "migrate",
        "diff",
        "--from-schema-datasource",
        schema,
        "--to-schema-datamodel",
        legacy,
        "--exit-code",
      ],
      input.DIRECT_URL,
      true,
    ) !== 0
  )
    throw new Error("Live schema differs from reviewed pre-launch snapshot");
  if (
    !process.argv.includes("--apply") ||
    process.env.RECONCILE_APPLY !== "true"
  ) {
    console.log(
      JSON.stringify({
        mode: "dry-run",
        schema: canonical === 0 ? "canonical" : "reviewed-legacy",
        historicalRows: history.length,
        backupVerified: true,
      }),
    );
    return;
  }
  if (canonical !== 0)
    command(
      ["db", "execute", "--schema", schema, "--file", sql],
      input.DIRECT_URL,
    );
  if (
    command(
      [
        "migrate",
        "diff",
        "--from-schema-datasource",
        schema,
        "--to-schema-datamodel",
        schema,
        "--exit-code",
      ],
      input.DIRECT_URL,
    ) !== 0
  )
    throw new Error("Post-upgrade schema parity failed");
  if (
    !history.some(
      (row) =>
        row.migration_name === "20261129000000_launch_foundation" &&
        row.finished_at,
    )
  )
    command(
      [
        "migrate",
        "resolve",
        "--applied",
        "20261129000000_launch_foundation",
        "--schema",
        schema,
      ],
      input.DIRECT_URL,
    );
  command(["migrate", "deploy", "--schema", schema], input.DIRECT_URL);
  console.log(
    JSON.stringify({
      mode: "applied",
      historicalRowsPreserved: history.length,
      schemaParity: true,
    }),
  );
}
main()
  .catch((error: unknown) => {
    const known = [
      "Database targets differ",
      "Project target mismatch",
      "Backup verification failed",
      "Unresolved failed migration exists",
      "Initial migration checksum differs",
      "Live schema differs from reviewed pre-launch snapshot",
      "Post-upgrade schema parity failed",
    ];
    console.error(
      JSON.stringify({
        event: "supabase_reconciliation_failed",
        kind: error instanceof Error ? error.name : "unknown",
        code:
          error !== null && typeof error === "object" && "code" in error
            ? String(error.code)
            : undefined,
        reason:
          error instanceof Error && known.includes(error.message)
            ? error.message
            : "Check configuration and subprocess status; secrets suppressed",
      }),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
