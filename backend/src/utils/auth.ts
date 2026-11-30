import {
  randomBytes,
  createHash,
  createHmac,
  scrypt as derive,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { getEnv } from "../config/env.js";
import { UnauthorizedError } from "./errors.js";
import type { JwtPayload } from "../types/index.js";
const scrypt = promisify(derive);
export function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
function refreshDigest(token: string): string {
  return createHmac("sha256", getEnv().REFRESH_TOKEN_SECRET)
    .update(token)
    .digest("hex");
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${hash.toString("hex")}`;
}
export async function comparePassword(
  password: string,
  stored: string,
): Promise<boolean> {
  if (stored.startsWith("$2")) return bcrypt.compare(password, stored);
  const [kind, salt, hex] = stored.split("$");
  if (kind !== "scrypt" || !salt || !hex || hex.length !== 128) return false;
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return timingSafeEqual(hash, Buffer.from(hex, "hex"));
}
const payloadSchema = z.object({
  userId: z.string(),
  role: z.enum(["USER", "PROPERTY_DEVELOPER", "ADMIN"]),
  developerId: z.string().optional(),
  version: z.number().int().default(0),
  iat: z.number(),
  exp: z.number(),
});
export function generateAccessToken(
  payload: Omit<JwtPayload, "iat" | "exp">,
): string {
  return jwt.sign(payload, getEnv().JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: getEnv().JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
  });
}
export function verifyAccessToken(token: string): JwtPayload {
  return payloadSchema.parse(
    jwt.verify(token, getEnv().JWT_SECRET, { algorithms: ["HS256"] }),
  );
}
export async function createRefreshToken(
  userId: string,
  userAgent?: string,
  ipAddress?: string,
) {
  const rawToken = randomBytes(48).toString("hex");
  const expiresAt = new Date(
    Date.now() + getEnv().REFRESH_TOKEN_EXPIRES_IN_DAYS * 86400000,
  );
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: refreshDigest(rawToken),
      expiresAt,
      userAgent: userAgent?.slice(0, 512),
      ipAddress,
    },
  });
  return { rawToken, expiresAt };
}
export async function rotateRefreshToken(raw: string) {
  return prisma.$transaction(async (tx) => {
    const token = await tx.refreshToken.findUnique({
      where: { tokenHash: refreshDigest(raw) },
    });
    if (!token || token.revokedAt || token.expiresAt <= new Date())
      throw new UnauthorizedError();
    const claimed = await tx.refreshToken.updateMany({
      where: { id: token.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count !== 1) throw new UnauthorizedError();
    const rawToken = randomBytes(48).toString("hex");
    const expiresAt = new Date(
      Date.now() + getEnv().REFRESH_TOKEN_EXPIRES_IN_DAYS * 86400000,
    );
    await tx.refreshToken.create({
      data: {
        userId: token.userId,
        tokenHash: refreshDigest(rawToken),
        expiresAt,
      },
    });
    return { userId: token.userId, rawToken, expiresAt };
  });
}
export async function revokeAllRefreshTokens(userId: string): Promise<void> {
  await prisma.$transaction([
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
    }),
  ]);
}
