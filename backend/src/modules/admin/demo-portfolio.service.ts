import { createHash } from "node:crypto";
import {
  Prisma,
  type PrismaClient,
  type PropertyCategory,
} from "@prisma/client";
import { registerSchema } from "../auth/auth.schema.js";
import { hashPassword } from "../../utils/auth.js";

export interface DemoPhoto {
  category: PropertyCategory;
  photoId: string;
  path: string;
}
export interface DemoPortfolioInput {
  sourceAdminId: string;
  email: string;
  password: string;
  expectedListings: number;
  assetOrigin: string;
  photos: DemoPhoto[];
}

/** Operator-only: transfer an explicitly counted demo portfolio without deleting users. */
export async function prepareDemoPortfolio(
  db: PrismaClient,
  input: DemoPortfolioInput,
) {
  const email = registerSchema.shape.email.parse(input.email);
  const passwordHash = await hashPassword(
    registerSchema.shape.password.parse(input.password),
  );
  const origin = new URL(input.assetOrigin);
  if (
    origin.protocol !== "https:" ||
    origin.pathname !== "/" ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash
  )
    throw new Error("Demo assets require a fixed HTTPS origin");
  for (const photo of input.photos)
    if (
      !/^\d{10,13}-[a-f0-9]{12}$/.test(photo.photoId) ||
      photo.path !== `/demo/property-photos/${photo.photoId}.webp`
    )
      throw new Error("Invalid bundled demo photograph");

  return db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET LOCAL lock_timeout='5s'");
      await tx.$executeRawUnsafe(
        'LOCK TABLE "user", property_developer, property, property_media IN SHARE ROW EXCLUSIVE MODE',
      );
      const admin = await tx.user.findUniqueOrThrow({
        where: { id: input.sourceAdminId },
        include: { developerProfile: true },
      });
      if (
        admin.role !== "ADMIN" ||
        !admin.developerProfile ||
        admin.email === email
      )
        throw new Error(
          "A distinct administrator ownership profile is required",
        );
      const existing = await tx.user.findUnique({
        where: { email },
        include: { developerProfile: true },
      });
      if (
        existing &&
        (existing.role !== "PROPERTY_DEVELOPER" ||
          existing.disabledAt ||
          existing.developerProfile?.deletedAt)
      )
        throw new Error(
          "Refusing to replace a non-provider or disabled identity",
        );
      const owners = [admin.developerProfile.id];
      if (existing?.developerProfile) owners.push(existing.developerProfile.id);
      const before = await tx.property.findMany({
        where: { propertyDeveloperId: { in: owners } },
        orderBy: { id: "asc" },
      });
      if (before.length !== input.expectedListings || before.length === 0)
        throw new Error("Portfolio count changed; review and back up again");
      const galleries = await tx.propertyMedia.findMany({
        where: { propertyId: { in: before.map((p) => p.id) } },
      });
      for (const item of galleries) {
        const url = new URL(item.url);
        if (
          url.hostname !== "res.cloudinary.com" &&
          !(
            url.origin === origin.origin &&
            url.pathname.startsWith("/demo/property-photos/") &&
            item.publicId.startsWith("demo/")
          )
        )
          throw new Error(
            "Portfolio contains non-demo media; review is required",
          );
      }
      for (const property of before) {
        const photos = input.photos.filter(
          (p) => p.category === property.category,
        );
        if (
          new Set(photos.map((p) => p.photoId)).size < 2 ||
          galleries.filter((m) => m.propertyId === property.id).length > 2
        )
          throw new Error(
            "Every category needs two unique photos and a reviewed gallery",
          );
      }

      const user = existing
        ? await tx.user.update({
            where: { id: existing.id },
            data: { passwordHash, sessionVersion: { increment: 1 } },
          })
        : await tx.user.create({
            data: {
              email,
              passwordHash,
              role: "PROPERTY_DEVELOPER",
              fullName: "Demo developer",
            },
          });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.passwordReset.deleteMany({ where: { userId: user.id } });
      const profile = {
        businessName: "Lumavok demo provider",
        city: "",
        phoneNumber: "",
        whatsappNumber: "",
        profileImageUrl: "",
        profileImagePublicId: "",
        contactConsent: false,
        approvalStatus: "PENDING",
        isVerified: false,
        verifiedSince: null,
        verifiedBy: null,
      };
      const owner = await tx.propertyDeveloper.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...profile },
        update: profile,
      });
      let addedMedia = 0;
      for (const property of before) {
        const photos = input.photos
          .filter((p) => p.category === property.category)
          .sort((a, b) => a.photoId.localeCompare(b.photoId));
        const seed =
          createHash("sha256").update(property.slug).digest().readUInt32BE(0) %
          photos.length;
        const current = galleries
          .filter((m) => m.propertyId === property.id)
          .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
        for (let order = 0; order < 2; order++) {
          const photo = photos[(seed + order) % photos.length];
          const media = {
            url: new URL(photo.path, origin).href,
            publicId: `demo/${photo.category.toLowerCase()}/${photo.photoId}`,
            order,
            isPrimary: order === 0,
            mediaType: "IMAGE" as const,
            altText:
              "Illustrative demo photograph; not a photograph of this property.",
          };
          if (current[order])
            await tx.propertyMedia.update({
              where: { id: current[order].id },
              data: media,
            });
          else {
            await tx.propertyMedia.create({
              data: { propertyId: property.id, ...media },
            });
            addedMedia++;
          }
        }
      }
      await tx.property.updateMany({
        where: { id: { in: before.map((p) => p.id) } },
        data: { propertyDeveloperId: owner.id },
      });
      await tx.appointment.updateMany({
        where: { propertyId: { in: before.map((p) => p.id) } },
        data: { propertyDeveloperId: owner.id },
      });
      await tx.notification.updateMany({
        where: { propertyDeveloperId: admin.developerProfile.id },
        data: { propertyDeveloperId: owner.id },
      });
      const after = await tx.property.findMany({
        where: { id: { in: before.map((p) => p.id) } },
        orderBy: { id: "asc" },
      });
      const retained = (rows: typeof before) =>
        rows.map(
          ({ propertyDeveloperId: _, updatedAt: __, ...content }) => content,
        );
      if (JSON.stringify(retained(before)) !== JSON.stringify(retained(after)))
        throw new Error("Listing content changed; transfer rolled back");
      await tx.auditEvent.create({
        data: {
          actorId: admin.id,
          targetId: user.id,
          action: "DEMO_PORTFOLIO_PREPARED",
          reason: `Owner-authorized transfer of ${before.length} listings to a pending demo provider; retained ${galleries.length} media identities and added ${addedMedia} illustrative photographs.`,
        },
      });
      return {
        email: user.email,
        role: user.role,
        approvalStatus: owner.approvalStatus,
        listings: after.length,
        media: after.length * 2,
        addedMedia,
        administratorPreserved: true,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30000,
    },
  );
}
