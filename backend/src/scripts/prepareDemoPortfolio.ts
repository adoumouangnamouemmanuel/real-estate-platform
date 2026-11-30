import "dotenv/config";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { PropertyCategory } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { prepareDemoPortfolio } from "../modules/admin/demo-portfolio.service.js";

const photoSchema = z.object({
  category: z.enum(["house", "apartment", "land", "commercial", "office"]),
  photoId: z.string().regex(/^\d{10,13}-[a-f0-9]{12}$/),
  path: z.string().startsWith("/demo/property-photos/"),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
async function main() {
  const input = z
    .object({
      DATABASE_URL: z.url(),
      DIRECT_URL: z.url(),
      DEMO_PROJECT: z.string().min(1),
      ADMIN_EMAIL: z.email(),
      DEMO_DEVELOPER_EMAIL: z.email(),
      DEMO_DEVELOPER_PASSWORD: z.string().min(8).max(128),
      DEMO_EXPECTED_LISTINGS: z.coerce.number().int().min(1),
      DEMO_ASSET_ORIGIN: z.url(),
      DEMO_BACKUP: z.string().min(1),
      DEMO_BACKUP_SHA256: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .parse(process.env);
  const direct = new URL(input.DIRECT_URL),
    runtime = new URL(input.DATABASE_URL);
  if (
    direct.hostname !== runtime.hostname ||
    direct.username !== runtime.username ||
    direct.pathname !== runtime.pathname
  )
    throw new Error("Database targets differ");
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(direct.hostname) &&
    (!direct.hostname.endsWith(".pooler.supabase.com") ||
      decodeURIComponent(direct.username) !== `postgres.${input.DEMO_PROJECT}`)
  )
    throw new Error("Project identity mismatch");
  const backup = await readFile(input.DEMO_BACKUP);
  if (
    backup.length < 100 ||
    createHash("sha256").update(backup).digest("hex") !==
      input.DEMO_BACKUP_SHA256
  )
    throw new Error("Backup verification failed");
  const origin = new URL(input.DEMO_ASSET_ORIGIN);
  if (
    origin.protocol !== "https:" ||
    origin.pathname !== "/" ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash
  )
    throw new Error("Invalid asset origin");
  const manifest = z
    .object({ version: z.literal(1), assets: z.array(photoSchema).min(10) })
    .parse(
      JSON.parse(
        await readFile(
          fileURLToPath(
            new URL(
              "../../../frontend/public/demo/property-photos/manifest.json",
              import.meta.url,
            ),
          ),
          "utf8",
        ),
      ),
    );
  for (const asset of manifest.assets) {
    if (asset.path !== `/demo/property-photos/${asset.photoId}.webp`)
      throw new Error("Invalid asset path");
    const bytes = await readFile(
      fileURLToPath(
        new URL(`../../../frontend/public${asset.path}`, import.meta.url),
      ),
    );
    if (createHash("sha256").update(bytes).digest("hex") !== asset.sha256)
      throw new Error("Local asset checksum mismatch");
    const response = await fetch(new URL(asset.path, origin), {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.includes("image/webp")
    )
      throw new Error("Deployed asset unavailable");
    if (
      createHash("sha256")
        .update(Buffer.from(await response.arrayBuffer()))
        .digest("hex") !== asset.sha256
    )
      throw new Error("Deployed asset checksum mismatch");
  }
  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: input.ADMIN_EMAIL.toLowerCase() },
  });
  if (admin.role !== "ADMIN")
    throw new Error("Administrator identity mismatch");
  if (
    !process.argv.includes("--apply") ||
    process.env.DEMO_PORTFOLIO_APPLY !== "true"
  ) {
    console.log(
      JSON.stringify({
        mode: "dry-run",
        assetsVerified: manifest.assets.length,
        backupVerified: true,
        expectedListings: input.DEMO_EXPECTED_LISTINGS,
        operation:
          "Preserve the administrator, transfer listings to a pending provider and assign illustrative photos",
      }),
    );
    return;
  }
  const result = await prepareDemoPortfolio(prisma, {
    sourceAdminId: admin.id,
    email: input.DEMO_DEVELOPER_EMAIL,
    password: input.DEMO_DEVELOPER_PASSWORD,
    expectedListings: input.DEMO_EXPECTED_LISTINGS,
    assetOrigin: origin.origin,
    photos: manifest.assets.map((asset) => ({
      ...asset,
      category: z.enum(PropertyCategory).parse(asset.category.toUpperCase()),
    })),
  });
  console.log(JSON.stringify(result));
}
main()
  .catch((error: unknown) => {
    console.error(
      JSON.stringify({
        event: "demo_portfolio_failed",
        kind: error instanceof Error ? error.name : "unknown",
        code:
          typeof error === "object" && error !== null && "code" in error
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
