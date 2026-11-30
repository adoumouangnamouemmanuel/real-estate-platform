import { uploadUrl } from "../uploads/storage.js";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "@prisma/client";
import { NotFoundError } from "../../utils/errors.js";
import { parsePagination, paginateResult } from "../../utils/pagination.js";
export interface PropertyFilters {
  q?: string;
  category?: string;
  listingType?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  sort?: "newest" | "price_asc" | "price_desc";
}
export interface GetPropertiesParams extends PropertyFilters {
  page?: number;
  pageSize?: number;
}
export const publicWhere: Prisma.PropertyWhereInput = {
  status: "ACTIVE",
  deletedAt: null,
  currency: { not: null },
  developer: {
    deletedAt: null,
    approvalStatus: "APPROVED",
    user: { disabledAt: null },
  },
};
export const propertyInclude = {
  media: { orderBy: { order: "asc" as const } },
  cityRef: { select: { name: true, countryCode: true } },
  district: { select: { name: true } },
} satisfies Prisma.PropertyInclude;
type ListingRow = Prisma.PropertyGetPayload<{
  include: typeof propertyInclude;
}>;
export function mapPropertyListItem(p: ListingRow) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    description: p.description,
    price: Number(p.price),
    currency: p.currency ?? undefined,
    rentPeriod: p.rentPeriod ?? undefined,
    feesDescription: p.feesDescription ?? undefined,
    listingType: p.listingType,
    category: p.category.toLowerCase(),
    city: p.cityText || p.cityRef?.name || "",
    countryCode: p.countryCode ?? undefined,
    region: p.region ?? "",
    district: p.districtText || p.district?.name || undefined,
    details: p.details ?? undefined,
    status: p.status,
    media: p.media.map((m) => ({
      url: m.url.startsWith("/uploads/") ? uploadUrl(m.publicId) : m.url,
      publicId: m.publicId,
      order: m.order,
    })),
    favoriteCount: p.favoriteCount,
    updatedAt: p.updatedAt.toISOString(),
    bedrooms: p.bedrooms ?? undefined,
    bathrooms: p.bathrooms ?? undefined,
    carSpaces: p.carSpaces ?? undefined,
    yearBuilt: p.yearBuilt ?? undefined,
    landSizeSqm: p.landSizeSqM ? Number(p.landSizeSqM) : undefined,
    buildingSizeSqm: p.buildingSizeSqM ? Number(p.buildingSizeSqM) : undefined,
  };
}
export async function getProperties(params: GetPropertiesParams = {}) {
  const { skip, take, page, pageSize } = parsePagination(params);
  const where: Prisma.PropertyWhereInput = { ...publicWhere };
  if (params.q)
    where.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { description: { contains: params.q, mode: "insensitive" } },
      { address: { contains: params.q, mode: "insensitive" } },
      { cityText: { contains: params.q, mode: "insensitive" } },
      { districtText: { contains: params.q, mode: "insensitive" } },
      { cityRef: { name: { contains: params.q, mode: "insensitive" } } },
      { district: { name: { contains: params.q, mode: "insensitive" } } },
    ];
  if (params.category)
    where.category =
      params.category.toUpperCase() as Prisma.EnumPropertyCategoryFilter["equals"];
  if (params.listingType)
    where.listingType = params.listingType as "SALE" | "RENT";
  if (params.city)
    where.AND = [
      {
        OR: [
          { cityRef: { name: { contains: params.city, mode: "insensitive" } } },
          { cityText: { contains: params.city, mode: "insensitive" } },
        ],
      },
    ];
  if (params.minPrice !== undefined || params.maxPrice !== undefined)
    where.price = { gte: params.minPrice, lte: params.maxPrice };
  if (params.minBedrooms !== undefined)
    where.bedrooms = { gte: params.minBedrooms };
  const orderBy: Prisma.PropertyOrderByWithRelationInput =
    params.sort === "price_asc"
      ? { price: "asc" }
      : params.sort === "price_desc"
        ? { price: "desc" }
        : { createdAt: "desc" };
  const [rows, total] = await Promise.all([
    prisma.property.findMany({
      where,
      skip,
      take,
      orderBy: [orderBy, { id: "asc" }],
      include: propertyInclude,
    }),
    prisma.property.count({ where }),
  ]);
  return paginateResult(rows.map(mapPropertyListItem), total, page, pageSize);
}
export async function getPropertyBySlug(slug: string) {
  const property = await prisma.property.findFirst({
    where: { ...publicWhere, OR: [{ slug }, { id: slug }] },
    include: {
      ...propertyInclude,
      features: { include: { feature: true } },
      developer: { include: { user: { select: { fullName: true } } } },
    },
  });
  if (!property) throw new NotFoundError("Property not found");
  const dev = property.developer;
  return {
    ...mapPropertyListItem(property),
    address: property.address,
    amenities: property.features.map((f) => f.feature.featureName),
    developer: {
      id: dev.id,
      slug: dev.id,
      name: dev.businessName || dev.user.fullName || "Developer",
      city: dev.city,
      region: "",
      isVerified: dev.isVerified,
      rating: Number(dev.averageRating) || undefined,
      logoUrl: dev.profileImageUrl || undefined,
      activeListings: await prisma.property.count({
        where: { ...publicWhere, propertyDeveloperId: dev.id },
      }),
    },
  };
}
export async function getRelatedProperties(id: string, limit = 4) {
  const source = await prisma.property.findFirst({
    where: { ...publicWhere, id },
  });
  if (!source) throw new NotFoundError("Property not found");
  return (
    await prisma.property.findMany({
      where: { ...publicWhere, id: { not: id }, category: source.category },
      take: limit,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      include: propertyInclude,
    })
  ).map(mapPropertyListItem);
}
