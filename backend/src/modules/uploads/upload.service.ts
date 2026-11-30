import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { prisma } from "../../config/prisma.js";
import {
  localUploadRoot,
  storeImage,
  removeImage,
  uploadUrl,
} from "./storage.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../utils/errors.js";
export const uploadRoot = localUploadRoot;
export async function saveFile(
  _originalName: string,
  buffer: Buffer,
  ownerId: string,
) {
  const image = sharp(buffer, {
    limitInputPixels: 25000000,
    failOn: "warning",
  });
  const metadata = await image.metadata().catch(() => {
    throw new BadRequestError("Invalid image content");
  });
  if (
    !metadata.format ||
    !["jpeg", "png", "webp"].includes(metadata.format) ||
    (metadata.pages ?? 1) > 1
  )
    throw new BadRequestError(
      "Only single-frame JPEG, PNG and WebP images are supported",
    );
  const output = await image
    .rotate()
    .resize({
      width: 1920,
      height: 1920,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer()
    .catch(() => {
      throw new BadRequestError("Unable to decode image");
    });
  const storageKey = `${randomUUID()}.webp`;
  await storeImage(storageKey, output);
  try {
    await prisma.upload.create({ data: { storageKey, ownerId } });
  } catch (error) {
    await removeImage(storageKey).catch(() =>
      console.error(
        JSON.stringify({
          event: "upload_rollback_cleanup_failed",
          id: storageKey,
        }),
      ),
    );
    throw error;
  }
  return {
    url: uploadUrl(storageKey),
    publicId: storageKey,
  };
}
export async function deleteUpload(publicId: string, ownerId: string) {
  if (!/^[a-f0-9-]{36}\.webp$/.test(publicId))
    throw new BadRequestError("Invalid upload identifier");
  await prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM upload WHERE storage_key=${publicId} FOR UPDATE`;
      const upload = await tx.upload.findFirst({
        where: { storageKey: publicId, ownerId },
      });
      if (!upload) throw new NotFoundError("Upload not found");
      if (await tx.propertyMedia.count({ where: { publicId } }))
        throw new ConflictError(
          "Remove the image from its listing before deleting it",
        );
      if (
        (await tx.user.count({ where: { avatarPublicId: publicId } })) ||
        (await tx.propertyDeveloper.count({
          where: {
            OR: [
              { profileImagePublicId: publicId },
              { coverImagePublicId: publicId },
            ],
          },
        }))
      )
        throw new ConflictError(
          "Remove the image from its profile before deleting it",
        );
      await removeImage(publicId);
      await tx.upload.delete({ where: { id: upload.id } });
    },
    { timeout: 15000 },
  );
}
export async function cleanupUnattachedUploads(limit = 100) {
  const cutoff = new Date(Date.now() - 86400000);
  const rows = await prisma.$queryRaw<
    Array<{ storageKey: string; ownerId: string }>
  >`SELECT u.storage_key AS "storageKey",u.owner_id AS "ownerId" FROM upload u WHERE u.created_at<${cutoff} AND NOT EXISTS (SELECT 1 FROM property_media p WHERE p.public_id=u.storage_key) AND NOT EXISTS (SELECT 1 FROM "user" a WHERE a.avatar_public_id=u.storage_key) AND NOT EXISTS (SELECT 1 FROM property_developer d WHERE d.profile_image_public_id=u.storage_key OR d.cover_image_public_id=u.storage_key) ORDER BY u.created_at LIMIT ${limit}`;
  for (const row of rows)
    try {
      await deleteUpload(row.storageKey, row.ownerId);
    } catch (error) {
      if (!(error instanceof ConflictError || error instanceof NotFoundError))
        throw error;
    }
}
