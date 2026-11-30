import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { getEnv } from "../../config/env.js";
import { ApiError } from "../../utils/errors.js";
function key(): Buffer {
  const value = getEnv().MAIL_ENCRYPTION_KEY;
  if (!value)
    throw new ApiError(
      503,
      "Email service is not configured.",
      "DELIVERY_UNAVAILABLE",
    );
  return Buffer.from(value, "hex");
}
export function encryptMail(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const payload = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return [
    iv.toString("hex"),
    cipher.getAuthTag().toString("hex"),
    payload.toString("hex"),
  ].join(":");
}
function decryptMail(value: string): string {
  const [iv, tag, payload] = value.split(":");
  const cipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "hex"));
  cipher.setAuthTag(Buffer.from(tag, "hex"));
  return Buffer.concat([
    cipher.update(Buffer.from(payload, "hex")),
    cipher.final(),
  ]).toString("utf8");
}
export async function enqueueMail(
  tx: Prisma.TransactionClient,
  recipient: string,
  subject: string,
  body: string,
  expiresAt: Date,
) {
  if (getEnv().MAIL_ENABLED !== "true" || !getEnv().SMTP_HOST)
    throw new ApiError(
      503,
      "Email delivery is currently unavailable.",
      "DELIVERY_UNAVAILABLE",
    );
  return tx.mailOutbox.create({
    data: { recipient, subject, body: encryptMail(body), expiresAt },
  });
}
export function mailTransport() {
  const env = getEnv();
  if (!env.SMTP_HOST)
    throw new ApiError(
      503,
      "Email service is not configured.",
      "DELIVERY_UNAVAILABLE",
    );
  return nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE === "true",
    requireTLS: env.NODE_ENV === "production",
    connectionTimeout: 10000,
    socketTimeout: 15000,
    ...(env.SMTP_USER
      ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } }
      : {}),
  });
}
let processing = false;
export async function deliverPendingMail(limit = 20) {
  if (processing || getEnv().MAIL_ENABLED !== "true") return;
  processing = true;
  try {
    const rows = await prisma.mailOutbox.findMany({
      where: {
        deliveredAt: null,
        availableAt: { lte: new Date() },
        expiresAt: { gt: new Date() },
        attempts: { lt: 10 },
      },
      orderBy: { availableAt: "asc" },
      take: limit,
    });
    for (const row of rows) {
      const claimed = await prisma.mailOutbox.updateMany({
        where: { id: row.id, availableAt: row.availableAt, deliveredAt: null },
        data: {
          attempts: { increment: 1 },
          availableAt: new Date(Date.now() + 60000),
        },
      });
      if (!claimed.count) continue;
      try {
        await mailTransport().sendMail({
          from: getEnv().MAIL_FROM,
          to: row.recipient,
          subject: row.subject,
          text: decryptMail(row.body),
          messageId: `<${row.id}@lumavok.local>`,
        });
        await prisma.mailOutbox.update({
          where: { id: row.id },
          data: { deliveredAt: new Date(), body: "", recipient: "[redacted]" },
        });
      } catch {
        console.error(
          JSON.stringify({
            event: "mail_delivery_failed",
            id: row.id,
            attempt: row.attempts + 1,
          }),
        );
      }
    }
    await prisma.mailOutbox.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    await prisma.rateLimit.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
  } finally {
    processing = false;
  }
}
