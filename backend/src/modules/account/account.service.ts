import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../utils/errors.js";
import type { AccountProfilePatch } from "./account.schema.js";
import { uploadUrl } from "../uploads/storage.js";

const accountSelect = {
  id: true,
  fullName: true,
  avatarPublicId: true,
  email: true,
  role: true,
  disabledAt: true,
  developerProfile: {
    select: {
      id: true,
      profileImageUrl: true,
      businessName: true,
      city: true,
      bio: true,
      whatsappNumber: true,
      phoneNumber: true,
      address: true,
      yearsOfExperience: true,
      specialization: true,
      languagesSpoken: true,
      approvalStatus: true,
      isVerified: true,
      contactConsent: true,
      updatedAt: true,
      deletedAt: true,
    },
  },
} satisfies Prisma.UserSelect;
type Account = Prisma.UserGetPayload<{ select: typeof accountSelect }>;

function serialize(account: Account | null) {
  if (!account || account.disabledAt) throw new NotFoundError();
  const profile =
    account.role === "PROPERTY_DEVELOPER" ? account.developerProfile : null;
  if (profile?.deletedAt || profile?.approvalStatus === "SUSPENDED")
    throw new ForbiddenError("Account access is suspended.");
  return {
    user: {
      id: account.id,
      fullName: account.fullName ?? "",
      avatarUrl: account.avatarPublicId
        ? uploadUrl(account.avatarPublicId)
        : undefined,
      email: account.email,
      role: account.role,
      ...(profile ? { developerId: profile.id } : {}),
    },
    provider: profile
      ? {
          id: profile.id,
          logoUrl: profile.profileImageUrl || undefined,
          businessName: profile.businessName ?? "",
          city: profile.city,
          bio: profile.bio ?? "",
          whatsappNumber: profile.whatsappNumber,
          phoneNumber: profile.phoneNumber,
          address: profile.address ?? "",
          yearsOfExperience: profile.yearsOfExperience,
          specialization: profile.specialization ?? "",
          languagesSpoken: profile.languagesSpoken ?? "",
          approvalStatus: profile.approvalStatus,
          isVerified: profile.isVerified,
          contactConsent: profile.contactConsent,
          revision: profile.updatedAt.toISOString(),
        }
      : null,
  };
}

export async function getAccountProfile(userId: string) {
  return serialize(
    await prisma.user.findUnique({
      where: { id: userId },
      select: accountSelect,
    }),
  );
}

export async function updateAccountProfile(
  userId: string,
  input: AccountProfilePatch,
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "user" WHERE id=${userId} FOR UPDATE`;
    const account = await tx.user.findUnique({
      where: { id: userId },
      select: accountSelect,
    });
    serialize(account);
    if (!account) throw new NotFoundError();
    if (input.provider) {
      const profile = account.developerProfile;
      if (account.role !== "PROPERTY_DEVELOPER" || !profile)
        throw new ForbiddenError();
      const { revision, ...fields } = input.provider;
      const identityChanged =
        fields.businessName !== undefined &&
        fields.businessName !== (profile.businessName ?? "");
      const updated = await tx.propertyDeveloper.updateMany({
        where: {
          id: profile.id,
          userId,
          updatedAt: new Date(revision),
          deletedAt: null,
          approvalStatus: { not: "SUSPENDED" },
        },
        data: {
          ...fields,
          ...(identityChanged
            ? {
                approvalStatus: "PENDING",
                isVerified: false,
                verifiedSince: null,
                verifiedBy: null,
              }
            : {}),
        },
      });
      if (updated.count !== 1)
        throw new ConflictError(
          "This profile changed. Reload before saving again.",
        );
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          targetId: profile.id,
          action: "PROVIDER_PROFILE_UPDATE",
          reason: JSON.stringify({
            fields: Object.keys(fields),
            identityReviewRequired: identityChanged,
          }),
        },
      });
    }
    if (input.fullName !== undefined) {
      await tx.user.update({
        where: { id: userId },
        data: { fullName: input.fullName },
      });
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          targetId: userId,
          action: "ACCOUNT_PROFILE_UPDATE",
          reason: "Account display name updated",
        },
      });
    }
    return serialize(
      await tx.user.findUnique({
        where: { id: userId },
        select: accountSelect,
      }),
    );
  });
}
