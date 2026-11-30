import { Prisma, type PrismaClient } from "@prisma/client";
import { hashPassword } from "../../utils/auth.js";

export interface PilotResetInput {
  email: string;
  password: string;
  expectedUsers: number;
  expectedProperties: number;
}

/** Operator-only reset: no HTTP route exposes this operation. */
export async function resetPilotAccounts(
  db: PrismaClient,
  input: PilotResetInput,
) {
  const passwordHash = await hashPassword(input.password);
  return db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout='5s'");
      await tx.$executeRawUnsafe(
        'LOCK TABLE "user", property_developer, property IN SHARE ROW EXCLUSIVE MODE',
      );
      const users = await tx.user.count();
      const properties = await tx.property.findMany({ orderBy: { id: "asc" } });
      if (
        users !== input.expectedUsers ||
        properties.length !== input.expectedProperties
      )
        throw new Error(
          "Source counts changed; audit and back up again before resetting accounts.",
        );
      const existing = await tx.user.findUnique({
        where: { email: input.email },
      });
      const mediaBefore = await tx.propertyMedia.count();
      const admin = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: {
              passwordHash,
              role: "ADMIN",
              fullName: "Emmanuel Adoum",
              disabledAt: null,
              sessionVersion: { increment: 1 },
            },
          })
        : await tx.user.create({
            data: {
              email: input.email,
              passwordHash,
              role: "ADMIN",
              fullName: "Emmanuel Adoum",
            },
          });
      await tx.refreshToken.deleteMany({ where: { userId: admin.id } });
      await tx.passwordReset.deleteMany({ where: { userId: admin.id } });
      // An ownership record does not confer provider API permissions on an administrator.
      const profile = {
        businessName: "Lumavok",
        phoneNumber: "",
        whatsappNumber: "",
        profileImageUrl: "",
        profileImagePublicId: "",
        city: "",
        approvalStatus: "PENDING",
        contactConsent: false,
        isVerified: false,
        verifiedSince: null,
        verifiedBy: null,
        averageRating: 0,
        totalRatings: 0,
      };
      const owner = await tx.propertyDeveloper.upsert({
        where: { userId: admin.id },
        create: { userId: admin.id, ...profile },
        update: profile,
      });
      await tx.property.updateMany({ data: { propertyDeveloperId: owner.id } });
      await tx.appointment.updateMany({
        data: { propertyDeveloperId: owner.id },
      });
      await tx.notification.updateMany({
        data: { propertyDeveloperId: owner.id },
      });
      await tx.propertyFavorite.deleteMany({});
      await tx.propertyDeveloperRating.deleteMany({});
      const removed = await tx.user.deleteMany({
        where: { id: { not: admin.id } },
      });
      // Favorites belonging to removed users cascade; keep stored counts consistent.
      for (const property of properties)
        await tx.property.update({
          where: { id: property.id },
          data: {
            favoriteCount: await tx.propertyFavorite.count({
              where: { propertyId: property.id },
            }),
          },
        });
      const after = await tx.property.findMany({ orderBy: { id: "asc" } });
      const content = (rows: typeof properties) =>
        rows.map(
          ({
            propertyDeveloperId: _,
            favoriteCount: __,
            updatedAt: ___,
            ...retained
          }) => retained,
        );
      if (
        JSON.stringify(content(properties)) !==
          JSON.stringify(content(after)) ||
        mediaBefore !== (await tx.propertyMedia.count())
      )
        throw new Error(
          "Listing preservation invariant failed; account reset rolled back.",
        );
      await tx.auditEvent.create({
        data: {
          actorId: admin.id,
          targetId: admin.id,
          action: "PILOT_ACCOUNTS_RESET",
          reason: `Explicit owner request: removed ${removed.count} old accounts; preserved and reassigned ${after.length} listings and ${mediaBefore} media references.`,
        },
      });
      return {
        email: admin.email,
        role: admin.role,
        reusedTargetIdentity: !!existing,
        removedAccounts: removed.count,
        preservedListings: after.length,
        preservedMedia: mediaBefore,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30000,
    },
  );
}
