import dotenv from "dotenv";
dotenv.config();
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { hashPassword } from "../utils/auth.js";
async function main() {
  if (process.env.ADMIN_BOOTSTRAP !== "true")
    throw new Error(
      "Set ADMIN_BOOTSTRAP=true explicitly for a reviewed target database.",
    );
  const input = z
    .object({
      ADMIN_EMAIL: z.email().transform((v) => v.toLowerCase()),
      ADMIN_PASSWORD: z.string().min(16).max(128),
    })
    .parse(process.env);
  const existing = await prisma.user.findUnique({
    where: { email: input.ADMIN_EMAIL },
  });
  if (existing) {
    if (existing.role !== "ADMIN")
      throw new Error(
        "Existing non-admin account will not be promoted by bootstrap.",
      );
    console.log("Administrator already exists; credentials unchanged.");
    return;
  }
  const passwordHash = await hashPassword(input.ADMIN_PASSWORD);
  await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: input.ADMIN_EMAIL,
        passwordHash,
        role: "ADMIN",
        fullName: "Lumavok administrator",
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: user.id,
        targetId: user.id,
        action: "ADMIN_BOOTSTRAPPED",
        reason: "Explicit operator bootstrap",
      },
    });
  });
  console.log(
    "Administrator created. Store credentials securely; no default account is seeded.",
  );
}
main()
  .catch(() => {
    console.error(
      "Administrator bootstrap failed. Check target configuration and required inputs; no credentials are logged.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
