import { requestLanguage } from "./utils/locale.js";
import express from "express";
import { randomUUID } from "node:crypto";
import cors from "cors";
import * as helmet from "helmet";
import cookieParser from "cookie-parser";
import { getEnv } from "./config/env.js";
import authRouter from "./modules/auth/auth.router.js";
import accountRouter from "./modules/account/account.router.js";
import propertyRouter from "./modules/properties/property.router.js";
import listingRouter from "./modules/listings/listing.router.js";
import developerRouter from "./modules/developers/developer.router.js";
import appointmentRouter from "./modules/appointments/appointment.router.js";
import notificationRouter from "./modules/notifications/notification.router.js";
import analyticsRouter from "./modules/analytics/analytics.router.js";
import dashboardRouter from "./modules/dashboard/dashboard.router.js";
import uploadRouter from "./modules/uploads/upload.router.js";
import favoriteRouter from "./modules/favorites/favorite.router.js";
import featureRouter from "./modules/features/feature.router.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { uploadRoot } from "./modules/uploads/upload.service.js";
import { prisma } from "./config/prisma.js";
import { sendSuccess } from "./utils/response.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { whatsappLink } from "./modules/developers/developer.service.js";
import { publicWhere } from "./modules/properties/property.service.js";
import adminRouter from "./modules/admin/admin.router.js";
import reportRouter from "./modules/reports/report.router.js";
import viewingRouter from "./modules/viewings/viewing.router.js";
import { timingSafeEqual } from "node:crypto";
import { deliverPendingMail } from "./modules/mail/mail.service.js";
import { cleanupUnattachedUploads } from "./modules/uploads/upload.service.js";

export function createApp(
  options: { afterResponse?: (task: Promise<unknown>) => void } = {},
) {
  const env = getEnv();
  const app = express();
  if (env.TRUSTED_PROXY_IP) app.set("trust proxy", [env.TRUSTED_PROXY_IP]);

  app.use(helmet.default());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  if (options.afterResponse)
    app.use((req, res, next) => {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
        const finished = new Promise<void>((resolve) => {
          res.once("finish", resolve);
          res.once("close", resolve);
        });
        options.afterResponse!(
          finished
            .then(() =>
              res.writableFinished && res.statusCode < 400
                ? deliverPendingMail(1)
                : undefined,
            )
            .catch(() =>
              console.error(
                JSON.stringify({ event: "post_response_delivery_failed" }),
              ),
            ),
        );
      }
      next();
    });
  app.use((req, res, next) => {
    res.setHeader("X-Request-Id", randomUUID());
    res.setHeader("Referrer-Policy", "no-referrer");
    if (req.path.startsWith("/api/"))
      res.setHeader("Cache-Control", "no-store");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      const origin = req.header("Origin");
      if (
        (origin && origin !== env.CORS_ORIGIN) ||
        (!origin &&
          env.NODE_ENV === "production" &&
          req.cookies[env.AUTH_COOKIE_NAME])
      ) {
        res.status(403).json({
          success: false,
          message: "Request origin is not allowed",
          code: "FORBIDDEN",
        });
        return;
      }
    }
    res.on("finish", () => {
      if (env.NODE_ENV !== "test")
        console.log(
          JSON.stringify({
            event: "http_request",
            requestId: res.getHeader("X-Request-Id"),
            method: req.method,
            route: req.route?.path ?? "unmatched",
            status: res.statusCode,
          }),
        );
    });
    next();
  });

  // Serve uploaded files locally
  app.use(
    "/uploads",
    express.static(uploadRoot(), {
      dotfiles: "deny",
      index: false,
      maxAge: "1d",
      setHeaders: (res) =>
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin"),
    }),
  );

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });
  app.get("/api/ready", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      if (
        env.MAIL_ENABLED === "true" &&
        (!env.SMTP_HOST || !env.MAIL_ENCRYPTION_KEY)
      )
        throw new Error("mail configuration missing");
      const stalled = await prisma.mailOutbox.count({
        where: {
          deliveredAt: null,
          OR: [
            { attempts: { gte: 10 } },
            { availableAt: { lt: new Date(Date.now() - 30 * 60000) } },
          ],
        },
      });
      res
        .status(stalled ? 503 : 200)
        .json({ status: stalled ? "degraded" : "ready" });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });
  app.get("/api/v1/capabilities", (_req, res) =>
    sendSuccess(res, {
      viewingRequests:
        env.MAIL_ENABLED === "true" &&
        !!env.SMTP_HOST &&
        !!env.MAIL_ENCRYPTION_KEY,
      passwordRecovery:
        env.MAIL_ENABLED === "true" &&
        !!env.SMTP_HOST &&
        !!env.MAIL_ENCRYPTION_KEY,
      maxUploadBytes: env.MAX_UPLOAD_MB * 1024 * 1024,
    }),
  );
  app.get("/api/internal/maintenance", async (req, res, next) => {
    const expected = env.CRON_SECRET,
      provided = req.header("Authorization")?.replace(/^Bearer /, "");
    if (
      !expected ||
      !provided ||
      Buffer.byteLength(provided) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
    ) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    try {
      await deliverPendingMail(1);
      await cleanupUnattachedUploads(1);
      res.json({ status: "processed" });
    } catch (error) {
      next(error);
    }
  });
  app.get("/api/v1/locations", async (_req, res, next) => {
    try {
      sendSuccess(
        res,
        await prisma.city.findMany({
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            countryCode: true,
            districts: {
              where: { isActive: true },
              select: { id: true, name: true },
            },
          },
          orderBy: { name: "asc" },
        }),
      );
    } catch (e) {
      next(e);
    }
  });
  app.get(
    "/api/v1/properties/:id/whatsapp-link",
    rateLimit("contact", 60),
    async (req, res, next) => {
      try {
        const property = await prisma.property.findFirst({
          where: { ...publicWhere, id: String(req.params.id) },
        });
        if (!property) {
          res.status(404).json({
            success: false,
            message: "Contact unavailable",
            code: "NOT_FOUND",
          });
          return;
        }
        sendSuccess(
          res,
          await whatsappLink(
            property.propertyDeveloperId,
            property.id,
            requestLanguage(req),
          ),
        );
      } catch (e) {
        next(e);
      }
    },
  );
  app.get(
    "/api/v1/developers/:id/whatsapp-link",
    rateLimit("contact", 60),
    async (req, res, next) => {
      try {
        sendSuccess(
          res,
          await whatsappLink(
            String(req.params.id),
            undefined,
            requestLanguage(req),
          ),
        );
      } catch (e) {
        next(e);
      }
    },
  );
  app.use("/api/v1/viewings", viewingRouter);
  app.use("/api/v1/reports", reportRouter);
  app.use("/api/v1/admin", adminRouter);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/account", accountRouter);
  app.use("/api/v1/properties", propertyRouter);
  // /me/* routes MUST come before /api/v1/developers to prevent Express from
  // matching the generic /:id or /:slug params in the developer router.
  app.use("/api/v1/developers/me/listings", listingRouter);
  app.use("/api/v1/developers/me/appointments", appointmentRouter);
  app.use("/api/v1/developers/me/notifications", notificationRouter);
  app.use("/api/v1/developers/me/analytics", analyticsRouter);
  app.use("/api/v1/developers/me/dashboard", dashboardRouter);
  app.use("/api/v1/developers", developerRouter);
  app.use("/api/v1/uploads", uploadRouter);
  app.use("/api/v1/favorites", favoriteRouter);
  app.use("/api/v1/features", featureRouter);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      message: "Endpoint not found",
      code: "NOT_FOUND",
    });
  });

  app.use(errorHandler);

  return app;
}
