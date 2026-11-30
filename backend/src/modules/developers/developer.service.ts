import { prisma } from "../../config/prisma.js";
import { getEnv } from "../../config/env.js";
import { NotFoundError } from "../../utils/errors.js";
import { parsePagination, paginateResult } from "../../utils/pagination.js";
import {
  publicWhere,
  propertyInclude,
  mapPropertyListItem,
} from "../properties/property.service.js";
import type { Prisma } from "@prisma/client";
export interface GetDevelopersParams {
  q?: string;
  city?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}
const visible = {
  deletedAt: null,
  approvalStatus: "APPROVED",
  user: { disabledAt: null },
} satisfies Prisma.PropertyDeveloperWhereInput;
const include = {
  user: { select: { fullName: true } },
  _count: { select: { properties: { where: publicWhere } } },
};
type Developer = Prisma.PropertyDeveloperGetPayload<{
  include: typeof include;
}>;
function map(d: Developer) {
  return {
    id: d.id,
    slug: d.id,
    name: d.businessName || d.user.fullName || "Developer",
    logoUrl: d.profileImageUrl || undefined,
    city: d.city,
    region: "",
    isVerified: d.isVerified,
    rating: Number(d.averageRating) || undefined,
    activeListings: d._count.properties,
    bio: d.bio || undefined,
  };
}
export async function getDevelopers(params: GetDevelopersParams = {}) {
  const { skip, take, page, pageSize } = parsePagination(params),
    where: Prisma.PropertyDeveloperWhereInput = { ...visible };
  if (params.city) where.city = { contains: params.city, mode: "insensitive" };
  if (params.q)
    where.OR = [
      { businessName: { contains: params.q, mode: "insensitive" } },
      { city: { contains: params.q, mode: "insensitive" } },
    ];
  const orderBy: Prisma.PropertyDeveloperOrderByWithRelationInput =
    params.sort === "name_asc"
      ? { businessName: "asc" }
      : params.sort === "listings_desc"
        ? { properties: { _count: "desc" } }
        : { averageRating: "desc" };
  const [rows, total] = await Promise.all([
    prisma.propertyDeveloper.findMany({
      where,
      skip,
      take,
      orderBy: [orderBy, { id: "asc" }],
      include,
    }),
    prisma.propertyDeveloper.count({ where }),
  ]);
  return paginateResult(rows.map(map), total, page, pageSize);
}
export async function getDeveloperCities() {
  const rows = await prisma.propertyDeveloper.findMany({
    where: visible,
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
    take: 100,
  });
  return rows.map((row) => row.city);
}
export async function getDeveloperBySlug(id: string) {
  const row = await prisma.propertyDeveloper.findFirst({
    where: { ...visible, id },
    include,
  });
  if (!row) throw new NotFoundError();
  return {
    ...map(row),
    bio: row.bio || "",
    coverImageUrl: row.coverImageUrl || undefined,
    email: "",
    contactAvailable:
      row.contactConsent && /^\+[1-9]\d{7,14}$/.test(row.whatsappNumber),
    socialLinks: {},
    totalListings: row._count.properties,
    yearsActive: row.yearsOfExperience ?? 0,
  };
}
export async function getDeveloperListings(
  id: string,
  params: { page?: number; pageSize?: number } = {},
) {
  if (
    !(await prisma.propertyDeveloper.findFirst({ where: { ...visible, id } }))
  )
    throw new NotFoundError();
  const { skip, take, page, pageSize } = parsePagination(params);
  const where = { ...publicWhere, propertyDeveloperId: id };
  const [rows, total] = await Promise.all([
    prisma.property.findMany({
      where,
      skip,
      take,
      include: propertyInclude,
      orderBy: { createdAt: "desc" },
    }),
    prisma.property.count({ where }),
  ]);
  return paginateResult(rows.map(mapPropertyListItem), total, page, pageSize);
}
export async function whatsappLink(
  id: string,
  propertyId?: string,
  language: "en" | "fr" = "en",
) {
  const dev = await prisma.propertyDeveloper.findFirst({
    where: { ...visible, id, contactConsent: true },
  });
  if (!dev || !/^\+[1-9]\d{7,14}$/.test(dev.whatsappNumber))
    throw new NotFoundError("Contact is not available");
  const property = propertyId
    ? await prisma.property.findFirst({
        where: { ...publicWhere, id: propertyId, propertyDeveloperId: id },
      })
    : null;
  if (propertyId && !property) throw new NotFoundError();
  const message =
    language === "fr"
      ? property
        ? `Bonjour, votre bien « ${property.title} » publié sur Lumavok Real State m’intéresse.`
        : `Bonjour, je souhaite en savoir plus sur les annonces de ${dev.businessName || "votre entreprise"} sur Lumavok Real State.`
      : property
        ? `Hi, I'm interested in ${property.title}, listed on Lumavok Real State.`
        : `Hi, I'd like to learn more about ${dev.businessName || "your properties"} on Lumavok Real State.`;
  const path = property
    ? `/properties/${encodeURIComponent(property.slug)}`
    : `/developers/${encodeURIComponent(dev.id)}`;
  const referenceUrl = new URL(path, getEnv().PUBLIC_WEB_URL).href;
  return {
    deeplink: `https://wa.me/${dev.whatsappNumber.slice(1)}?text=${encodeURIComponent(`${message}\n\n${referenceUrl}`)}`,
  };
}
