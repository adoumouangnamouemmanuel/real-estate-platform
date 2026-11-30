import type { RequestHandler } from "express";
import { prisma } from "../config/prisma.js";
import { verifyAccessToken } from "../utils/auth.js";
import { ForbiddenError, UnauthorizedError } from "../utils/errors.js";
import type { AuthenticatedRequest } from "../types/index.js";
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) throw new UnauthorizedError();
    const payload = verifyAccessToken(header.slice(7));
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { developerProfile: true },
    });
    if (
      !user ||
      user.disabledAt ||
      user.sessionVersion !== payload.version ||
      user.role !== payload.role
    )
      throw new UnauthorizedError();
    if (
      user.developerProfile?.deletedAt ||
      user.developerProfile?.approvalStatus === "SUSPENDED"
    )
      throw new ForbiddenError("Account access is suspended.");
    (req as AuthenticatedRequest).user = {
      ...payload,
      developerId: user.developerProfile?.id,
    };
    next();
  } catch (error) {
    next(error instanceof ForbiddenError ? error : new UnauthorizedError());
  }
};
export function authorize(...roles: string[]): RequestHandler {
  return (req, _res, next) => {
    const user = (req as AuthenticatedRequest).user;
    if (!user) return next(new UnauthorizedError());
    if (
      !roles.includes(user.role) ||
      (user.role === "PROPERTY_DEVELOPER" && !user.developerId)
    )
      return next(new ForbiddenError());
    next();
  };
}
