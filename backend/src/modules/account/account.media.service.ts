import { prisma } from "../../config/prisma.js";
import { BadRequestError, ForbiddenError } from "../../utils/errors.js";
import { saveFile, deleteUpload } from "../uploads/upload.service.js";
import { getAccountProfile } from "./account.service.js";

export type AccountImageKind = "avatar" | "logo";

async function removeObsolete(key: string | null, ownerId: string) {
  if (!key || !/^[a-f0-9-]{36}\.webp$/.test(key)) return;
  await deleteUpload(key, ownerId).catch(() =>
    console.error(
      JSON.stringify({ event: "account_image_cleanup_deferred", key }),
    ),
  );
}

export async function setAccountImage(
  userId: string,
  kind: AccountImageKind,
  file?: { buffer: Buffer; originalname: string },
  remove = false,
) {
  const account = await getAccountProfile(userId);
  if (kind === "logo" && !account.provider) throw new ForbiddenError();
  if (!remove && !file) throw new BadRequestError("No file uploaded");
  const ownerId = kind === "logo" ? account.provider!.id : userId;
  const uploaded = file
    ? await saveFile(file.originalname, file.buffer, ownerId)
    : null;
  let oldKey: string | null = null;
  try {
    await prisma.$transaction(async (tx) => {
      if (uploaded)
        await tx.$queryRaw`SELECT id FROM upload WHERE storage_key=${uploaded.publicId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "user" WHERE id=${userId} FOR UPDATE`;
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: { developerProfile: true },
      });
      if (
        user.disabledAt ||
        user.developerProfile?.deletedAt ||
        user.developerProfile?.approvalStatus === "SUSPENDED"
      )
        throw new ForbiddenError();
      if (kind === "avatar") {
        oldKey = user.avatarPublicId;
        await tx.user.update({
          where: { id: userId },
          data: { avatarPublicId: uploaded?.publicId ?? null },
        });
      } else {
        const provider = user.developerProfile;
        if (user.role !== "PROPERTY_DEVELOPER" || !provider)
          throw new ForbiddenError();
        oldKey = provider.profileImagePublicId;
        await tx.propertyDeveloper.update({
          where: { id: provider.id },
          data: {
            profileImagePublicId: uploaded?.publicId ?? "",
            profileImageUrl: uploaded?.url ?? "",
          },
        });
      }
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          targetId: ownerId,
          action: "ACCOUNT_IMAGE_UPDATE",
          reason: `${kind}:${remove ? "removed" : "replaced"}`,
        },
      });
    });
  } catch (error) {
    if (uploaded) await removeObsolete(uploaded.publicId, ownerId);
    throw error;
  }
  await removeObsolete(oldKey, ownerId);
  return getAccountProfile(userId);
}
