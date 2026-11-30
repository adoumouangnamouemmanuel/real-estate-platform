import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { uploadUrl } from "../uploads/storage.js";
import { prisma } from "../../config/prisma.js";
import { getEnv } from "../../config/env.js";
import {
  hashPassword,
  comparePassword,
  generateAccessToken,
  createRefreshToken,
  rotateRefreshToken,
  revokeAllRefreshTokens,
  tokenHash,
} from "../../utils/auth.js";
import {
  UnauthorizedError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  ApiError,
} from "../../utils/errors.js";
import { enqueueMail } from "../mail/mail.service.js";
import type {
  LoginInput,
  RegisterInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from "./auth.schema.js";
export interface AuthSession {
  user: {
    id: string;
    fullName: string | null;
    email: string;
    role: string;
    developerId?: string;
    avatarUrl?: string;
  };
  accessToken: string;
}
async function session(user: User): Promise<AuthSession> {
  const profile = await prisma.propertyDeveloper.findUnique({
    where: { userId: user.id },
  });
  if (
    user.disabledAt ||
    profile?.deletedAt ||
    profile?.approvalStatus === "SUSPENDED"
  )
    throw new ForbiddenError("Account access is suspended.");
  return {
    user: {
      id: user.id,
      fullName: user.fullName,
      avatarUrl: user.avatarPublicId
        ? uploadUrl(user.avatarPublicId)
        : undefined,
      email: user.email,
      role: user.role,
      developerId: profile?.id,
    },
    accessToken: generateAccessToken({
      userId: user.id,
      role: user.role,
      developerId: profile?.id,
      version: user.sessionVersion,
    }),
  };
}
export async function login(input: LoginInput, agent?: string, ip?: string) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Also do password work for an unknown account to reduce the cheap enumeration path.
  const valid = user
    ? await comparePassword(input.password, user.passwordHash)
    : (await hashPassword(input.password), false);
  if (!user || !valid) throw new UnauthorizedError("Invalid email or password");
  const auth = await session(user);
  const token = await createRefreshToken(user.id, agent, ip);
  return {
    session: auth,
    refreshToken: token.rawToken,
    expiresAt: token.expiresAt,
  };
}
export async function register(
  input: RegisterInput,
  agent?: string,
  ip?: string,
) {
  if (await prisma.user.findUnique({ where: { email: input.email } }))
    throw new ConflictError("An account with this email already exists");
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.$transaction(async (tx) => {
    const account = await tx.user.create({
      data: {
        email: input.email,
        fullName: input.fullName,
        passwordHash,
        role: input.role,
      },
    });
    if (input.role === "PROPERTY_DEVELOPER") {
      if (
        !(await tx.city.findFirst({
          where: { name: input.city, isActive: true },
        }))
      )
        throw new BadRequestError("Choose an available city.");
      await tx.propertyDeveloper.create({
        data: {
          userId: account.id,
          businessName: input.businessName,
          city: input.city!,
          whatsappNumber: input.whatsappNumber!,
          phoneNumber: input.whatsappNumber!,
          profileImageUrl: "",
          profileImagePublicId: "",
          contactConsent: input.contactConsent,
          approvalStatus: "PENDING",
        },
      });
    }
    return account;
  });
  const auth = await session(user);
  const token = await createRefreshToken(user.id, agent, ip);
  return {
    session: auth,
    refreshToken: token.rawToken,
    expiresAt: token.expiresAt,
  };
}
export async function refresh(raw: string, _agent?: string, _ip?: string) {
  if (!/^[a-f0-9]{96}$/.test(raw)) throw new UnauthorizedError();
  const token = await rotateRefreshToken(raw);
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: token.userId },
  });
  return {
    session: await session(user),
    refreshToken: token.rawToken,
    expiresAt: token.expiresAt,
  };
}
export async function logout(userId: string) {
  await revokeAllRefreshTokens(userId);
}
export async function forgotPassword(input: ForgotPasswordInput) {
  if (
    getEnv().MAIL_ENABLED !== "true" ||
    !getEnv().SMTP_HOST ||
    !getEnv().MAIL_ENCRYPTION_KEY
  )
    throw new ApiError(
      503,
      "Email service is not configured.",
      "DELIVERY_UNAVAILABLE",
    );
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || user.disabledAt) return;
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 30 * 60000);
  await prisma.$transaction(async (tx) => {
    await tx.passwordReset.updateMany({
      where: { userId: user.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    await tx.passwordReset.create({
      data: { userId: user.id, tokenHash: tokenHash(token), expiresAt },
    });
    await enqueueMail(
      tx,
      user.email,
      "Reset your Lumavok Real State password",
      `Reset your password: ${getEnv().PUBLIC_WEB_URL}/reset-password?token=${token}\nThis link expires in 30 minutes.`,
      expiresAt,
    );
  });
}
export async function resetPassword(input: ResetPasswordInput) {
  const passwordHash = await hashPassword(input.password);
  await prisma.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findUnique({
      where: { tokenHash: tokenHash(input.token) },
    });
    if (!reset || reset.consumedAt || reset.expiresAt < new Date())
      throw new BadRequestError(
        "This reset link is invalid or has expired.",
        "INVALID_TOKEN",
      );
    const claimed = await tx.passwordReset.updateMany({
      where: { id: reset.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (!claimed.count)
      throw new BadRequestError(
        "This reset link is invalid or has expired.",
        "INVALID_TOKEN",
      );
    await tx.user.update({
      where: { id: reset.userId },
      data: { passwordHash, sessionVersion: { increment: 1 } },
    });
    await tx.refreshToken.updateMany({
      where: { userId: reset.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await tx.passwordReset.updateMany({
      where: { userId: reset.userId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
  });
}
export async function validateResetToken(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return { valid: false, expired: false };
  const row = await prisma.passwordReset.findUnique({
    where: { tokenHash: tokenHash(token) },
  });
  return {
    valid: !!row && !row.consumedAt && row.expiresAt > new Date(),
    expired: !!row && row.expiresAt <= new Date(),
  };
}
