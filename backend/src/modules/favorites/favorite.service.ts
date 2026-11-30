import { prisma } from "../../config/prisma.js";
import { publicWhere } from "../properties/property.service.js";
import { NotFoundError } from "../../utils/errors.js";
export async function getFavorites(userId: string) {
  const rows = await prisma.propertyFavorite.findMany({
    where: { userId, property: publicWhere },
    select: { propertyId: true },
  });
  return { ids: rows.map((row) => row.propertyId), countDeltas: {} };
}
export async function setFavorite(
  userId: string,
  propertyId: string,
  desired?: boolean,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM property WHERE id=${propertyId} FOR UPDATE`;
    if (
      !(await tx.property.findFirst({
        where: { id: propertyId, ...publicWhere },
      }))
    )
      throw new NotFoundError("Property not found");
    const existing = await tx.propertyFavorite.findUnique({
      where: { userId_propertyId: { userId, propertyId } },
    });
    const added = desired ?? !existing;
    if (added && !existing) {
      await tx.propertyFavorite.create({ data: { userId, propertyId } });
      await tx.property.update({
        where: { id: propertyId },
        data: { favoriteCount: { increment: 1 } },
      });
    }
    if (!added && existing) {
      await tx.propertyFavorite.delete({ where: { id: existing.id } });
      await tx.property.update({
        where: { id: propertyId },
        data: { favoriteCount: { decrement: 1 } },
      });
    }
    const rows = await tx.propertyFavorite.findMany({
      where: { userId, property: publicWhere },
      select: { propertyId: true },
    });
    return { ids: rows.map((row) => row.propertyId), countDeltas: {}, added };
  });
}
export const toggleFavorite = setFavorite;
