import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import { authenticate, authorize } from "../../middleware/auth.js";
import { validate } from "../../middleware/validation.js";
import { sendSuccess } from "../../utils/response.js";
import { NotFoundError } from "../../utils/errors.js";
import { parsePagination, paginateResult } from "../../utils/pagination.js";
import type { AuthenticatedRequest } from "../../types/index.js";
import { getListings } from "../listings/listing.service.js";
import {
  getAdminSummary,
  getAdminListing,
  getAdminProvider,
  listAdminListings,
  listAdminProviders,
} from "./admin.service.js";
import { PropertyStatus } from "@prisma/client";
const router = Router();
router.use(authenticate, authorize("ADMIN"));
const paging = z.object({
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});
const reason = z.string().trim().min(5).max(1000);
const searchPaging = paging.extend({
  q: z.string().trim().max(100).optional(),
});
router.get("/summary", async (_req, res, next) => {
  try {
    sendSuccess(res, await getAdminSummary());
  } catch (error) {
    next(error);
  }
});
router.get(
  "/listings",
  validate(
    searchPaging.extend({ status: z.enum(PropertyStatus).optional() }),
    "query",
  ),
  async (_req, res, next) => {
    try {
      sendSuccess(res, await listAdminListings(res.locals.query));
    } catch (error) {
      next(error);
    }
  },
);
router.get("/listings/:id", async (req, res, next) => {
  try {
    sendSuccess(res, await getAdminListing(String(req.params.id)));
  } catch (error) {
    next(error);
  }
});
router.get("/developers/:id", async (req, res, next) => {
  try {
    sendSuccess(res, await getAdminProvider(String(req.params.id)));
  } catch (error) {
    next(error);
  }
});
router.get("/portfolio", validate(paging, "query"), async (req, res, next) => {
  try {
    const owner = (req as AuthenticatedRequest).user.developerId;
    if (!owner) {
      const { page, pageSize } = parsePagination(res.locals.query);
      sendSuccess(res, paginateResult([], 0, page, pageSize));
      return;
    }
    sendSuccess(res, await getListings(owner, res.locals.query));
  } catch (error) {
    next(error);
  }
});
router.get(
  "/developers",
  validate(
    searchPaging.extend({
      status: z.enum(["PENDING", "APPROVED", "SUSPENDED"]).optional(),
    }),
    "query",
  ),
  async (_req, res, next) => {
    try {
      sendSuccess(res, await listAdminProviders(res.locals.query));
    } catch (e) {
      next(e);
    }
  },
);
router.patch(
  "/developers/:id",
  validate(
    z
      .object({
        approvalStatus: z.enum(["PENDING", "APPROVED", "SUSPENDED"]).optional(),
        isVerified: z.boolean().optional(),
        reason,
      })
      .strict()
      .refine(
        (v) => v.approvalStatus !== undefined || v.isVerified !== undefined,
        "Choose an action",
      ),
  ),
  async (req, res, next) => {
    try {
      const actor = (req as AuthenticatedRequest).user.userId,
        id = String(req.params.id);
      const result = await prisma.$transaction(async (tx) => {
        const provider = await tx.propertyDeveloper.findUnique({
          where: { id },
          include: { user: { select: { role: true } } },
        });
        if (
          !provider ||
          provider.deletedAt ||
          provider.user.role !== "PROPERTY_DEVELOPER"
        )
          throw new NotFoundError();
        const updated = await tx.propertyDeveloper.update({
          where: { id },
          data: {
            approvalStatus: req.body.approvalStatus,
            ...(req.body.isVerified !== undefined
              ? {
                  isVerified: req.body.isVerified,
                  verifiedSince: req.body.isVerified ? new Date() : null,
                  verifiedBy: req.body.isVerified ? actor : null,
                }
              : {}),
          },
        });
        if (req.body.approvalStatus === "SUSPENDED") {
          await tx.user.update({
            where: { id: provider.userId },
            data: { sessionVersion: { increment: 1 } },
          });
          await tx.refreshToken.updateMany({
            where: { userId: provider.userId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
        await tx.auditEvent.create({
          data: {
            actorId: actor,
            targetId: id,
            action: "DEVELOPER_REVIEW",
            reason: req.body.reason,
          },
        });
        return {
          id: updated.id,
          approvalStatus: updated.approvalStatus,
          isVerified: updated.isVerified,
        };
      });
      sendSuccess(res, result);
    } catch (e) {
      next(e);
    }
  },
);
router.patch(
  "/listings/:id",
  validate(
    z.object({ reason, status: z.enum(["SUSPENDED", "DRAFT"]) }).strict(),
  ),
  async (req, res, next) => {
    try {
      await prisma.$transaction(async (tx) => {
        const id = String(req.params.id);
        if (!(await tx.property.findUnique({ where: { id } })))
          throw new NotFoundError();
        await tx.property.update({
          where: { id },
          data: { status: req.body.status },
        });
        await tx.auditEvent.create({
          data: {
            actorId: (req as AuthenticatedRequest).user.userId,
            targetId: id,
            action: "LISTING_MODERATED",
            reason: req.body.reason,
          },
        });
      });
      sendSuccess(res, null);
    } catch (e) {
      next(e);
    }
  },
);
router.get("/reports", validate(paging, "query"), async (_req, res, next) => {
  try {
    const { skip, take, page, pageSize } = parsePagination(res.locals.query);
    const [rows, total] = await Promise.all([
      prisma.report.findMany({ skip, take, orderBy: { createdAt: "desc" } }),
      prisma.report.count(),
    ]);
    sendSuccess(res, paginateResult(rows, total, page, pageSize));
  } catch (e) {
    next(e);
  }
});
router.patch(
  "/reports/:id",
  validate(
    z
      .object({
        status: z.enum(["UNDER_REVIEW", "RESOLVED", "DISMISSED"]),
        reason,
      })
      .strict(),
  ),
  async (req, res, next) => {
    try {
      await prisma.$transaction(async (tx) => {
        const id = String(req.params.id);
        if (!(await tx.report.findUnique({ where: { id } })))
          throw new NotFoundError();
        await tx.report.update({
          where: { id },
          data: { status: req.body.status, resolutionNote: req.body.reason },
        });
        await tx.auditEvent.create({
          data: {
            actorId: (req as AuthenticatedRequest).user.userId,
            targetId: id,
            action: "REPORT_REVIEW",
            reason: req.body.reason,
          },
        });
      });
      sendSuccess(res, null);
    } catch (e) {
      next(e);
    }
  },
);
router.get("/audit", validate(paging, "query"), async (_req, res, next) => {
  try {
    const { skip, take, page, pageSize } = parsePagination(res.locals.query);
    const [items, total] = await Promise.all([
      prisma.auditEvent.findMany({
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.auditEvent.count(),
    ]);
    sendSuccess(res, paginateResult(items, total, page, pageSize));
  } catch (e) {
    next(e);
  }
});
export default router;
