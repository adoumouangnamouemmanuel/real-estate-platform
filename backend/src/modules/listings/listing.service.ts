import { randomUUID } from "node:crypto";
import type { Prisma, PropertyStatus } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/errors.js";
import { parsePagination, paginateResult } from "../../utils/pagination.js";
import {
  mapPropertyListItem,
  propertyInclude,
} from "../properties/property.service.js";
import type { ListingPatch } from "./listing.schema.js";
import { propertyDetailsSchema } from "./listing.schema.js";
const transitions: Record<PropertyStatus, PropertyStatus[]> = {
  DRAFT: ["ACTIVE"],
  ACTIVE: ["RESERVED", "SOLD", "SUSPENDED"],
  RESERVED: ["ACTIVE", "SOLD"],
  SUSPENDED: ["ACTIVE"],
  SOLD: [],
};
function assertLocationCountry(row: {
  countryCode: string | null;
  cityRef: { countryCode: string | null } | null;
}) {
  if (
    row.countryCode &&
    row.cityRef?.countryCode &&
    row.countryCode !== row.cityRef.countryCode
  )
    throw new BadRequestError("Choose a city in the selected country");
}
export interface GetListingsParams {
  q?: string;
  status?: string;
  category?: string;
  listingType?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}
export async function getListings(
  owner: string,
  params: GetListingsParams = {},
) {
  const { skip, take, page, pageSize } = parsePagination(params);
  const where: Prisma.PropertyWhereInput = {
    propertyDeveloperId: owner,
    deletedAt: null,
  };
  if (params.status) where.status = params.status as PropertyStatus;
  if (params.category)
    where.category =
      params.category.toUpperCase() as Prisma.EnumPropertyCategoryFilter["equals"];
  if (params.listingType)
    where.listingType = params.listingType as "SALE" | "RENT";
  if (params.q)
    where.OR = [
      { title: { contains: params.q, mode: "insensitive" } },
      { cityText: { contains: params.q, mode: "insensitive" } },
      { cityRef: { name: { contains: params.q, mode: "insensitive" } } },
    ];
  const orderBy: Prisma.PropertyOrderByWithRelationInput =
    params.sort === "price_asc"
      ? { price: "asc" }
      : params.sort === "price_desc"
        ? { price: "desc" }
        : params.sort === "title_asc"
          ? { title: "asc" }
          : { updatedAt: "desc" };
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
export async function getStatusCounts(owner: string) {
  const counts = await prisma.property.groupBy({
    by: ["status"],
    where: { propertyDeveloperId: owner, deletedAt: null },
    _count: { status: true },
  });
  const result = { DRAFT: 0, ACTIVE: 0, RESERVED: 0, SOLD: 0, SUSPENDED: 0 };
  for (const row of counts) result[row.status] = row._count.status;
  return result;
}
export async function getListingForEdit(owner: string, id: string) {
  const row = await prisma.property.findFirst({
    where: { id, propertyDeveloperId: owner, deletedAt: null },
    include: { ...propertyInclude, features: { include: { feature: true } } },
  });
  if (!row) throw new NotFoundError("Listing not found");
  return {
    ...mapPropertyListItem(row),
    address: row.address,
    amenities: row.features.map((f) => f.feature.featureName),
  };
}
async function patchData(
  tx: Prisma.TransactionClient,
  owner: string,
  patch: ListingPatch,
  cityId?: string | null,
  listingId?: string,
  currentCountry?: string | null,
) {
  const {
    media,
    amenities,
    city,
    district,
    region,
    landSizeSqm,
    buildingSizeSqm,
    category,
    listingType,
    ...fields
  } = patch;
  const data: Prisma.PropertyUncheckedUpdateInput = { ...fields };
  if (region !== undefined) data.region = region;
  if (category) data.category = category;
  if (listingType) data.listingType = listingType;
  if (landSizeSqm !== undefined) data.landSizeSqM = landSizeSqm;
  if (buildingSizeSqm !== undefined) data.buildingSizeSqM = buildingSizeSqm;
  if (city !== undefined) {
    const row = city
      ? await tx.city.findFirst({
          where: {
            name: { equals: city, mode: "insensitive" },
            isActive: true,
          },
        })
      : null;
    if (
      row?.countryCode &&
      (patch.countryCode || currentCountry) &&
      row.countryCode !== (patch.countryCode || currentCountry)
    )
      throw new BadRequestError("Choose a city in the selected country");
    data.cityId = row?.id ?? null;
    if (!patch.countryCode && row?.countryCode)
      data.countryCode = row.countryCode;
    data.cityText = row ? null : city || null;
    cityId = row?.id;
    data.districtId = null;
    data.districtText = null;
  }
  if (district !== undefined) {
    const row =
      district && cityId
        ? await tx.district.findFirst({
            where: {
              cityId,
              name: { equals: district, mode: "insensitive" },
              isActive: true,
            },
          })
        : null;
    data.districtId = row?.id ?? null;
    data.districtText = row ? null : district || null;
  }
  if (media) {
    const keys = media.map((m) => m.publicId);
    for (const key of [...keys].sort())
      await tx.$queryRaw`SELECT id FROM upload WHERE storage_key=${key} FOR UPDATE`;
    if (new Set(keys).size !== keys.length)
      throw new BadRequestError("Duplicate media");
    const uploads = await tx.upload.findMany({
      where: { ownerId: owner, storageKey: { in: keys } },
    });
    const linked = listingId
      ? await tx.propertyMedia.findMany({
          where: { propertyId: listingId, publicId: { in: keys } },
        })
      : [];
    const allowed = new Set([
      ...uploads.map((file) => file.storageKey),
      ...linked.map((file) => file.publicId),
    ]);
    if (keys.some((key) => !allowed.has(key)))
      throw new ForbiddenError("Media must belong to your account");
    data.media = {
      deleteMany: {},
      create: media.map((m, index) => ({
        url: uploads.some((file) => file.storageKey === m.publicId)
          ? `/uploads/${m.publicId}`
          : linked.find((file) => file.publicId === m.publicId)!.url,
        publicId: m.publicId,
        order: index,
        mediaType: "IMAGE",
      })),
    };
  }
  if (amenities) {
    const features = await tx.feature.findMany({
      where: { featureName: { in: [...new Set(amenities)] } },
    });
    if (features.length !== new Set(amenities).size)
      throw new BadRequestError("Unknown amenity");
    data.features = {
      deleteMany: {},
      create: features.map((f) => ({ featureId: f.id })),
    };
  }
  return data;
}
async function assertPublish(tx: Prisma.TransactionClient, id: string) {
  const row = await tx.property.findUniqueOrThrow({
    where: { id },
    include: {
      media: true,
      features: { include: { feature: true } },
      cityRef: true,
      developer: true,
    },
  });
  if (row.developer.approvalStatus !== "APPROVED")
    throw new ForbiddenError(
      "Your provider application must be approved before publication.",
    );
  const missing: string[] = [];
  for (const [key, value] of Object.entries({
    title: row.title,
    description: row.description,
    address: row.address,
    currency: row.currency,
    feesDescription: row.feesDescription,
    city: row.cityText || row.cityRef?.isActive,
    photos: row.media.length,
    price: row.price.greaterThan(0),
    rentPeriod: row.listingType !== "RENT" || row.rentPeriod,
    landSize: row.category !== "LAND" || row.landSizeSqM?.greaterThan(0),
  }))
    if (!value) missing.push(key);
  if (missing.length)
    throw new BadRequestError(
      `Complete these fields before publishing: ${missing.join(", ")}`,
      "INCOMPLETE_LISTING",
    );
  const details = propertyDetailsSchema.safeParse(row.details ?? {});
  if (
    !details.success ||
    details.data.additional?.some(
      (item) => !item.label.trim() || !item.value.trim(),
    )
  )
    throw new BadRequestError(
      "Complete both fields in each extra detail, or remove the empty row.",
    );
  for (const item of row.features)
    if (!item.feature.propertyCategories.includes(row.category.toLowerCase()))
      throw new BadRequestError("An amenity does not apply to this category.");
}
export async function createListing(owner: string, patch: ListingPatch = {}) {
  return prisma.$transaction(async (tx) => {
    const id = randomUUID();
    await tx.property.create({
      data: {
        id,
        propertyDeveloperId: owner,
        title: patch.title || "Untitled Listing",
        slug: `${(patch.title || "listing")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .slice(0, 70)}-${id.slice(0, 8)}`,
        description: "",
        address: "",
        category: "APARTMENT",
        listingType: "SALE",
        price: 0,
      },
    });
    const data = await patchData(tx, owner, patch);
    const created = await tx.property.update({
      where: { id },
      data,
      include: propertyInclude,
    });
    assertLocationCountry(created);
    return mapPropertyListItem(created);
  });
}
export async function updateListing(
  owner: string,
  id: string,
  patch: ListingPatch,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM property WHERE id=${id} AND property_developer_id=${owner} FOR UPDATE`;
    const row = await tx.property.findFirst({
      where: { id, propertyDeveloperId: owner, deletedAt: null },
    });
    if (!row) throw new NotFoundError("Listing not found");
    if (
      patch.countryCode &&
      row.countryCode &&
      patch.countryCode !== row.countryCode &&
      patch.city === undefined
    )
      throw new BadRequestError("Re-enter the city after changing country");
    const data = await patchData(
      tx,
      owner,
      patch,
      row.cityId,
      id,
      row.countryCode,
    );
    const updated = await tx.property.update({
      where: { id },
      data,
      include: propertyInclude,
    });
    assertLocationCountry(updated);
    if (updated.status === "ACTIVE") await assertPublish(tx, id);
    return mapPropertyListItem(updated);
  });
}
export async function updateListingStatus(
  owner: string,
  id: string,
  status: PropertyStatus,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM property WHERE id=${id} AND property_developer_id=${owner} FOR UPDATE`;
    const row = await tx.property.findFirst({
      where: { id, propertyDeveloperId: owner, deletedAt: null },
    });
    if (!row) throw new NotFoundError("Listing not found");
    if (!transitions[row.status].includes(status))
      throw new BadRequestError(
        "Invalid listing transition",
        "INVALID_TRANSITION",
      );
    if (status === "ACTIVE") await assertPublish(tx, id);
    const updated = await tx.property.update({
      where: { id },
      data: {
        status,
        ...(status === "ACTIVE" && !row.publishedAt
          ? { publishedAt: new Date() }
          : {}),
      },
      include: propertyInclude,
    });
    if (status === "ACTIVE" || status === "SUSPENDED")
      await tx.notification.create({
        data: {
          propertyDeveloperId: owner,
          type: status === "ACTIVE" ? "LISTING_PUBLISHED" : "LISTING_SUSPENDED",
          title: `Listing ${status.toLowerCase()}`,
          message: row.title,
        },
      });
    return mapPropertyListItem(updated);
  });
}
export async function deleteListing(owner: string, id: string) {
  const result = await prisma.property.updateMany({
    where: {
      id,
      propertyDeveloperId: owner,
      deletedAt: null,
      status: { in: ["DRAFT", "SUSPENDED"] },
    },
    data: { deletedAt: new Date() },
  });
  if (!result.count)
    throw new BadRequestError("Listing cannot be deleted", "NOT_DELETABLE");
}
export async function bulkUpdateStatus(
  owner: string,
  ids: string[],
  status: PropertyStatus,
) {
  const updated: string[] = [],
    skipped: string[] = [];
  for (const id of [...new Set(ids)])
    try {
      await updateListingStatus(owner, id, status);
      updated.push(id);
    } catch (error) {
      if (
        error instanceof BadRequestError ||
        error instanceof NotFoundError ||
        error instanceof ForbiddenError
      )
        skipped.push(id);
      else throw error;
    }
  return { updated, skipped };
}
export async function bulkDelete(owner: string, ids: string[]) {
  const deleted: string[] = [],
    skipped: string[] = [];
  for (const id of [...new Set(ids)])
    try {
      await deleteListing(owner, id);
      deleted.push(id);
    } catch (error) {
      if (error instanceof BadRequestError) skipped.push(id);
      else throw error;
    }
  return { deleted, skipped };
}
