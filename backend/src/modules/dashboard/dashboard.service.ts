import { prisma } from "../../config/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import { getListings, getStatusCounts } from "../listings/listing.service.js";
import {
  getAppointments,
  getStatusCounts as appointmentCounts,
  mapAppointment,
} from "../appointments/appointment.service.js";
import { mapNotification } from "../notifications/notification.service.js";
export async function getDashboard(owner: string) {
  const developer = await prisma.propertyDeveloper.findUnique({
    where: { id: owner },
    include: { user: { select: { fullName: true } } },
  });
  if (!developer) throw new NotFoundError();
  const [
    recent,
    counts,
    appointments,
    requested,
    completed,
    upcoming,
    inbox,
    unread,
    overdue,
    history,
  ] = await Promise.all([
    getListings(owner, { pageSize: 5 }),
    getStatusCounts(owner),
    appointmentCounts(owner),
    getAppointments(owner, { status: "REQUESTED", pageSize: 5 }),
    getAppointments(owner, {
      status: "COMPLETED",
      pageSize: 5,
      sort: "date_desc",
    }),
    prisma.appointment.findMany({
      where: {
        propertyDeveloperId: owner,
        status: { in: ["CONFIRMED", "RESCHEDULED"] },
        scheduledFor: { gte: new Date() },
      },
      orderBy: [{ scheduledFor: "asc" }, { id: "asc" }],
      take: 5,
      include: {
        property: { select: { id: true, title: true } },
        history: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.notification.findMany({
      where: { propertyDeveloperId: owner },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 5,
    }),
    prisma.notification.count({
      where: { propertyDeveloperId: owner, status: "UNREAD" },
    }),
    prisma.appointment.count({
      where: {
        propertyDeveloperId: owner,
        status: { in: ["REQUESTED", "CONFIRMED", "RESCHEDULED"] },
        scheduledFor: { lt: new Date() },
      },
    }),
    prisma.appointmentHistory.findMany({
      where: { appointment: { propertyDeveloperId: owner } },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: 6,
    }),
  ]);
  const actionNeeded: Array<{
    type: string;
    severity: "high" | "medium";
    title: string;
    description: string;
    count: number;
    href: string;
  }> = [];
  if (overdue)
    actionNeeded.push({
      type: "OVERDUE_APPOINTMENTS",
      severity: overdue >= 3 ? "high" : "medium",
      title: `${overdue} overdue appointments`,
      description: "These appointments have passed their scheduled time.",
      count: overdue,
      href: "/appointments?timeframe=overdue",
    });
  if (appointments.REQUESTED)
    actionNeeded.push({
      type: "PENDING_REQUESTS",
      severity: "medium",
      title: `${appointments.REQUESTED} pending viewing requests`,
      description: "Property seekers are waiting for a response.",
      count: appointments.REQUESTED,
      href: "/appointments?status=REQUESTED",
    });
  return {
    summary: {
      developerName:
        developer.user.fullName || developer.businessName || "Developer",
      companyName:
        developer.businessName || developer.user.fullName || "Provider",
    },
    metrics: {
      totalProperties: Object.values(counts).reduce((a, b) => a + b, 0),
      activeListings: counts.ACTIVE,
      draftListings: counts.DRAFT,
      appointmentRequests: appointments.REQUESTED,
      unreadNotifications: unread,
    },
    recentListings: recent.items,
    appointmentOverview: {
      upcoming: upcoming.map(mapAppointment),
      requested: requested.items,
      completed: completed.items,
    },
    actionNeeded,
    recentNotifications: inbox.map(mapNotification),
    recentActivity: history.map((h) => ({
      id: h.id,
      type: h.type,
      message: h.message,
      timestamp: h.createdAt.toISOString(),
    })),
  };
}
