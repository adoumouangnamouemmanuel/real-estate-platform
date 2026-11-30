import { type Prisma, PropertyStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import {
  parsePagination,
  paginateResult,
  type PaginationParams,
} from "../../utils/pagination.js";
import {
  mapPropertyListItem,
  propertyInclude,
  publicWhere,
} from "../properties/property.service.js";

const providerWhere: Prisma.PropertyDeveloperWhereInput = {
  deletedAt: null,
  user: { role: "PROPERTY_DEVELOPER" },
};
const providerSelect = {
  id: true,
  businessName: true,
  city: true,
  approvalStatus: true,
  isVerified: true,
  verifiedSince: true,
  phoneNumber: true,
  whatsappNumber: true,
  contactConsent: true,
  createdAt: true,
  user: { select: { email: true, fullName: true, disabledAt: true } },
  _count: { select: { properties: { where: { deletedAt: null } } } },
} satisfies Prisma.PropertyDeveloperSelect;

export async function getAdminSummary() {
  const [
    providers,
    pendingProviders,
    verifiedProviders,
    listings,
    publicListings,
    openReports,
  ] = await prisma.$transaction([
    prisma.propertyDeveloper.count({ where: providerWhere }),
    prisma.propertyDeveloper.count({
      where: { ...providerWhere, approvalStatus: "PENDING" },
    }),
    prisma.propertyDeveloper.count({
      where: { ...providerWhere, isVerified: true },
    }),
    prisma.property.count({ where: { deletedAt: null } }),
    prisma.property.count({ where: publicWhere }),
    prisma.report.count({
      where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
    }),
  ]);
  return {
    providers,
    pendingProviders,
    verifiedProviders,
    listings,
    publicListings,
    openReports,
  };
}
export async function listAdminProviders(
  params: PaginationParams & { q?: string; status?: string },
) {
  const { page, pageSize, skip, take } = parsePagination(params);
  const where: Prisma.PropertyDeveloperWhereInput = {
    ...providerWhere,
    ...(params.status ? { approvalStatus: params.status } : {}),
    ...(params.q
      ? {
          OR: [
            { businessName: { contains: params.q, mode: "insensitive" } },
            { city: { contains: params.q, mode: "insensitive" } },
            { user: { email: { contains: params.q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [items, total] = await prisma.$transaction([
    prisma.propertyDeveloper.findMany({
      where,
      select: providerSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    prisma.propertyDeveloper.count({ where }),
  ]);
  return paginateResult(items, total, page, pageSize);
}
export async function getAdminProvider(id: string) {
  const provider = await prisma.propertyDeveloper.findFirst({
    where: { id, ...providerWhere },
    select: providerSelect,
  });
  if (!provider) throw new NotFoundError();
  return provider;
}
const listingInclude = {
  ...propertyInclude,
  developer: {
    select: {
      id: true,
      businessName: true,
      approvalStatus: true,
      user: { select: { email: true } },
    },
  },
} satisfies Prisma.PropertyInclude;
export async function listAdminListings(
  params: PaginationParams & { q?: string; status?: PropertyStatus },
) {
  const { page, pageSize, skip, take } = parsePagination(params);
  const where: Prisma.PropertyWhereInput = {
    deletedAt: null,
    ...(params.status ? { status: params.status } : {}),
    ...(params.q
      ? {
          OR: [
            { title: { contains: params.q, mode: "insensitive" } },
            { slug: { contains: params.q, mode: "insensitive" } },
            {
              developer: {
                businessName: { contains: params.q, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.property.findMany({
      where,
      include: listingInclude,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip,
      take,
    }),
    prisma.property.count({ where }),
  ]);
  return paginateResult(
    rows.map((row) => ({
      ...mapPropertyListItem(row),
      provider: row.developer,
    })),
    total,
    page,
    pageSize,
  );
}
export async function getAdminListing(id: string) {
  const row = await prisma.property.findFirst({
    where: { id, deletedAt: null },
    include: listingInclude,
  });
  if (!row) throw new NotFoundError();
  const isPublic =
    (await prisma.property.count({ where: { id, ...publicWhere } })) > 0;
  return {
    ...mapPropertyListItem(row),
    provider: row.developer,
    address: row.address,
    description: row.description,
    publicHref: isPublic ? `/properties/${row.slug}` : null,
  };
}
