import "dotenv/config";
import { stat } from "node:fs/promises";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { resetPilotAccounts } from "../modules/admin/pilot-reset.service.js";

async function main() {
  const input = z
    .object({
      ADMIN_EMAIL: z.email(),
      ADMIN_PASSWORD: z.string().min(16).max(128),
      EXPECTED_USER_COUNT: z.coerce.number().int().min(1),
      EXPECTED_PROPERTY_COUNT: z.coerce.number().int().min(0),
      PILOT_RESET_BACKUP: z.string().min(1),
      DIRECT_URL: z.url(),
      DATABASE_URL: z.url(),
      PILOT_RESET_PROJECT: z.string().min(1),
    })
    .parse(process.env);
  const target = new URL(input.DIRECT_URL);
  const runtimeTarget = new URL(input.DATABASE_URL);
  if (
    runtimeTarget.hostname !== target.hostname ||
    runtimeTarget.username !== target.username ||
    runtimeTarget.pathname !== target.pathname
  )
    throw new Error("Runtime and administrative targets differ");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname);
  if (
    !local &&
    (!target.hostname.endsWith(".pooler.supabase.com") ||
      decodeURIComponent(target.username) !==
        `postgres.${input.PILOT_RESET_PROJECT}`)
  )
    throw new Error("Target project mismatch");
  const backup = await stat(input.PILOT_RESET_BACKUP);
  if (!backup.isFile() || backup.size < 100)
    throw new Error("A non-empty reviewed backup is required");
  if (!process.argv.includes("--apply") || process.env.PILOT_RESET !== "true") {
    console.log(
      JSON.stringify({
        mode: "dry-run",
        users: await prisma.user.count(),
        properties: await prisma.property.count(),
        operation:
          "Replace accounts with one administrator and preserve listing ownership/content",
      }),
    );
    return;
  }
  console.log(
    JSON.stringify(
      await resetPilotAccounts(prisma, {
        email: input.ADMIN_EMAIL.toLowerCase(),
        password: input.ADMIN_PASSWORD,
        expectedUsers: input.EXPECTED_USER_COUNT,
        expectedProperties: input.EXPECTED_PROPERTY_COUNT,
      }),
    ),
  );
}
main()
  .catch((error: unknown) => {
    console.error(
      JSON.stringify({
        event: "pilot_reset_failed",
        kind: error instanceof Error ? error.name : "unknown",
        reason:
          error instanceof Error &&
          [
            "Runtime and administrative targets differ",
            "Target project mismatch",
            "A non-empty reviewed backup is required",
            "Source counts changed; audit and back up again before resetting accounts.",
            "Target email already exists; refusing an implicit privilege change.",
            "Listing preservation invariant failed; account reset rolled back.",
          ].includes(error.message)
            ? error.message
            : undefined,
        code:
          error !== null && typeof error === "object" && "code" in error
            ? String(error.code)
            : undefined,
        fields:
          error instanceof z.ZodError
            ? error.issues.map((issue) => issue.path.join("."))
            : undefined,
      }),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
