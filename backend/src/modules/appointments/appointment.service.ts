import { randomBytes } from "node:crypto";
import type {
  Prisma,
  AppointmentStatus,
  NotificationType,
} from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { getEnv } from "../../config/env.js";
import { tokenHash } from "../../utils/auth.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../utils/errors.js";
import { parsePagination, paginateResult } from "../../utils/pagination.js";
import { publicWhere } from "../properties/property.service.js";
import { enqueueMail } from "../mail/mail.service.js";
const transitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED", "RESCHEDULED"],
  CONFIRMED: ["RESCHEDULED", "COMPLETED", "NO_SHOW", "CANCELLED"],
  RESCHEDULED: [
    "CONFIRMED",
    "RESCHEDULED",
    "COMPLETED",
    "NO_SHOW",
    "CANCELLED",
  ],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};
const include = {
  property: { select: { id: true, title: true } },
  history: { orderBy: { createdAt: "asc" as const } },
};
type AppointmentRow = Prisma.AppointmentGetPayload<{ include: typeof include }>;
export function mapAppointment(a: AppointmentRow) {
  return {
    id: a.id,
    propertyId: a.propertyId,
    propertyTitle: a.property.title,
    clientName: a.clientName,
    scheduledFor: a.scheduledFor.toISOString(),
    status: a.status,
    previousScheduledFor: a.previousScheduledFor?.toISOString(),
    history: a.history.map((h) => ({
      id: h.id,
      type: h.type,
      message: h.message,
      timestamp: h.createdAt.toISOString(),
    })),
  };
}
export interface GetAppointmentsParams {
  q?: string;
  status?: string;
  timeframe?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
}
export async function getAppointments(
  owner: string,
  params: GetAppointmentsParams = {},
) {
  const { skip, take, page, pageSize } = parsePagination(params);
  const where: Prisma.AppointmentWhereInput = { propertyDeveloperId: owner };
  if (params.status) where.status = params.status as AppointmentStatus;
  if (params.q)
    where.OR = [
      { clientName: { contains: params.q, mode: "insensitive" } },
      { property: { title: { contains: params.q, mode: "insensitive" } } },
    ];
  const now = new Date(),
    start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  if (params.timeframe) {
    where.status = { notIn: ["COMPLETED", "CANCELLED", "NO_SHOW"] };
    where.scheduledFor =
      params.timeframe === "today"
        ? { gte: start, lt: end }
        : params.timeframe === "upcoming"
          ? { gt: now }
          : { lt: start };
  }
  const [rows, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take,
      orderBy: [
        { scheduledFor: params.sort === "date_desc" ? "desc" : "asc" },
        { id: "asc" },
      ],
      include,
    }),
    prisma.appointment.count({ where }),
  ]);
  return paginateResult(rows.map(mapAppointment), total, page, pageSize);
}
export async function getStatusCounts(owner: string) {
  const counts = await prisma.appointment.groupBy({
    by: ["status"],
    where: { propertyDeveloperId: owner },
    _count: { status: true },
  });
  const result = {
    REQUESTED: 0,
    CONFIRMED: 0,
    RESCHEDULED: 0,
    COMPLETED: 0,
    CANCELLED: 0,
    NO_SHOW: 0,
  };
  for (const r of counts) result[r.status] = r._count.status;
  return result;
}
export async function getAppointment(owner: string, id: string) {
  const row = await prisma.appointment.findFirst({
    where: { id, propertyDeveloperId: owner },
    include,
  });
  if (!row) throw new NotFoundError();
  return mapAppointment(row);
}
function future(value: string) {
  const date = new Date(value);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getTime() <= Date.now() ||
    date.getTime() > Date.now() + 90 * 86400000
  )
    throw new BadRequestError(
      "Choose a future time within 90 days, including its time zone.",
    );
  return date;
}
async function change(
  tx: Prisma.TransactionClient,
  id: string,
  owner: string | undefined,
  status: AppointmentStatus,
  time?: string,
) {
  await tx.$queryRaw`SELECT id FROM appointment WHERE id=${id} FOR UPDATE`;
  const row = await tx.appointment.findFirst({
    where: { id, ...(owner ? { propertyDeveloperId: owner } : {}) },
  });
  if (!row) throw new NotFoundError();
  if (row.status === status && !time)
    return mapAppointment(
      await tx.appointment.findUniqueOrThrow({ where: { id }, include }),
    );
  if (!transitions[row.status].includes(status))
    throw new ConflictError(
      "Appointment status changed or this transition is not allowed.",
    );
  const scheduled = time ? future(time) : undefined;
  await tx.appointment.update({
    where: { id },
    data: {
      status,
      version: { increment: 1 },
      ...(scheduled
        ? {
            previousScheduledFor: row.scheduledFor,
            scheduledFor: scheduled,
            ...(row.managementHash
              ? {
                  managementExpiresAt: new Date(
                    scheduled.getTime() + 7 * 86400000,
                  ),
                }
              : {}),
          }
        : {}),
    },
  });
  await tx.appointmentHistory.create({
    data: {
      appointmentId: id,
      type: `APPOINTMENT_${status}`,
      message: scheduled
        ? "Viewing rescheduled."
        : `Viewing ${status.toLowerCase()}.`,
    },
  });
  await tx.notification.create({
    data: {
      propertyDeveloperId: row.propertyDeveloperId,
      type: `APPOINTMENT_${status}` as NotificationType,
      title: "Viewing updated",
      message: `Viewing ${status.toLowerCase()}.`,
    },
  });
  if (row.clientEmail)
    await enqueueMail(
      tx,
      row.clientEmail,
      "Your Lumavok viewing was updated",
      `Viewing status: ${status}. Scheduled time (UTC): ${(scheduled ?? row.scheduledFor).toISOString()}.`,
      new Date(Date.now() + 86400000),
    );
  return mapAppointment(
    await tx.appointment.findUniqueOrThrow({ where: { id }, include }),
  );
}
export async function updateStatus(owner: string, id: string, status: string) {
  return prisma.$transaction((tx) =>
    change(tx, id, owner, status as AppointmentStatus),
  );
}
export async function reschedule(
  owner: string,
  id: string,
  scheduledFor: string,
) {
  return prisma.$transaction((tx) =>
    change(tx, id, owner, "RESCHEDULED", scheduledFor),
  );
}
export async function bulkUpdateStatus(
  owner: string,
  ids: string[],
  status: string,
) {
  const updated: string[] = [],
    skipped: string[] = [];
  for (const id of [...new Set(ids)])
    try {
      await updateStatus(owner, id, status);
      updated.push(id);
    } catch (error) {
      if (error instanceof ConflictError || error instanceof NotFoundError)
        skipped.push(id);
      else throw error;
    }
  return { updated, skipped };
}
export interface ViewingRequest {
  propertyId: string;
  clientName: string;
  clientEmail: string;
  scheduledFor: string;
  consent: true;
}
export async function requestViewing(
  input: ViewingRequest,
  idempotencyKey: string,
) {
  const scheduledFor = new Date(input.scheduledFor),
    requestKey = tokenHash(idempotencyKey);
  const requestFingerprint = tokenHash(
    JSON.stringify([
      input.propertyId,
      input.clientName,
      input.clientEmail,
      input.scheduledFor,
    ]),
  );
  return prisma.$transaction(async (tx) => {
    // Serialize on a stable key without exposing the key or relying on client identity.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${requestKey},0))::text`;
    const existing = await tx.appointment.findUnique({ where: { requestKey } });
    if (existing) {
      if (existing.requestFingerprint !== requestFingerprint)
        throw new ConflictError(
          "This request key was already used for another request.",
        );
      return { received: true };
    }
    future(input.scheduledFor);
    const property = await tx.property.findFirst({
      where: { ...publicWhere, id: input.propertyId },
    });
    if (!property) throw new NotFoundError("Property is no longer available");
    const raw = randomBytes(32).toString("hex"),
      expiresAt = new Date(scheduledFor.getTime() + 7 * 86400000);
    const appointment = await tx.appointment.create({
      data: {
        propertyId: property.id,
        propertyDeveloperId: property.propertyDeveloperId,
        clientName: input.clientName,
        clientEmail: input.clientEmail,
        scheduledFor,
        requestKey,
        requestFingerprint,
        managementHash: tokenHash(raw),
        managementExpiresAt: expiresAt,
        history: {
          create: {
            type: "APPOINTMENT_REQUESTED",
            message: "Viewing requested.",
          },
        },
      },
    });
    await tx.notification.create({
      data: {
        propertyDeveloperId: property.propertyDeveloperId,
        type: "APPOINTMENT_REQUESTED",
        title: "New viewing request",
        message: `Viewing requested for ${property.title}`,
        link: `/appointments?appointment=${appointment.id}`,
      },
    });
    await enqueueMail(
      tx,
      input.clientEmail,
      "Lumavok viewing request received",
      `Your viewing request was received, not yet confirmed. Time (UTC): ${scheduledFor.toISOString()}. Manage your request: ${getEnv().PUBLIC_WEB_URL}/viewings/manage?token=${raw}`,
      new Date(Date.now() + 86400000),
    );
    return { received: true };
  });
}
async function managed(tx: Prisma.TransactionClient, raw: string) {
  if (!/^[a-f0-9]{64}$/.test(raw)) throw new NotFoundError();
  const row = await tx.appointment.findUnique({
    where: { managementHash: tokenHash(raw) },
    include,
  });
  if (!row || !row.managementExpiresAt || row.managementExpiresAt < new Date())
    throw new NotFoundError("Viewing link expired or invalid");
  return row;
}
export async function manageViewing(
  raw: string,
  status?: "CANCELLED",
  scheduledFor?: string,
) {
  return prisma.$transaction(async (tx) => {
    const row = await managed(tx, raw);
    if (status || scheduledFor) {
      if (
        scheduledFor &&
        !(await tx.property.findFirst({
          where: { ...publicWhere, id: row.propertyId },
        }))
      )
        throw new BadRequestError("Property is no longer available");
      await change(
        tx,
        row.id,
        undefined,
        status ?? "RESCHEDULED",
        scheduledFor,
      );
    }
    const updated = await tx.appointment.findUniqueOrThrow({
      where: { id: row.id },
      include,
    });
    return {
      propertyTitle: updated.property.title,
      scheduledFor: updated.scheduledFor.toISOString(),
      status: updated.status,
    };
  });
}
