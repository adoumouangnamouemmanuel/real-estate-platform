import { z } from "zod";
import { api } from "@/lib/api";
import type {
  ActionNeededItem,
  ActivityItem,
  AppointmentOverview,
  DashboardMetrics,
  DashboardSummary,
  Notification,
  Property,
  ApiResponse,
} from "@/types";

interface DashboardSnapshot {
  summary: DashboardSummary;
  metrics: DashboardMetrics;
  recentListings: Property[];
  appointmentOverview: AppointmentOverview;
  actionNeeded: ActionNeededItem[];
  recentNotifications: Notification[];
  recentActivity: ActivityItem[];
}

const actionNeededSchema: z.ZodType<ActionNeededItem> = z.object({
  type: z
    .enum([
      "OVERDUE_APPOINTMENTS",
      "STALE_DRAFTS",
      "HIGH_CANCELLATION_RATE",
      "NEW_APPOINTMENT_REQUESTS",
      "SUSPENDED_LISTINGS",
      "PENDING_REQUESTS",
    ])
    .transform((type) =>
      type === "PENDING_REQUESTS" ? "NEW_APPOINTMENT_REQUESTS" : type,
    ),
  severity: z.enum(["high", "medium"]),
  title: z.string(),
  description: z.string(),
  count: z.number().int().nonnegative(),
  href: z.string().regex(/^\/(?!\/)/),
});

/** The developer dashboard's data seam. Every method calls one backend endpoint. */
export const dashboardService = {
  getDashboard: (): Promise<DashboardSnapshot> =>
    api
      .get<
        ApiResponse<
          Omit<DashboardSnapshot, "actionNeeded"> & { actionNeeded: unknown }
        >
      >("/developers/me/dashboard")
      .then((res) => ({
        ...res.data.data,
        actionNeeded: z
          .array(actionNeededSchema)
          .parse(res.data.data.actionNeeded),
      })),

  getSummary: (): Promise<DashboardSummary> =>
    dashboardService.getDashboard().then((d) => d.summary),

  getMetrics: (): Promise<DashboardMetrics> =>
    dashboardService.getDashboard().then((d) => d.metrics),

  getRecentListings: (limit = 5): Promise<Property[]> =>
    dashboardService
      .getDashboard()
      .then((d) => d.recentListings.slice(0, limit)),

  getActionNeeded: (): Promise<ActionNeededItem[]> =>
    dashboardService.getDashboard().then((d) => d.actionNeeded),

  getAppointmentOverview: (): Promise<AppointmentOverview> =>
    dashboardService.getDashboard().then((d) => d.appointmentOverview),

  getNotifications: (limit = 5): Promise<Notification[]> =>
    dashboardService
      .getDashboard()
      .then((d) => d.recentNotifications.slice(0, limit)),

  getActivity: (limit = 6): Promise<ActivityItem[]> =>
    dashboardService
      .getDashboard()
      .then((d) => d.recentActivity.slice(0, limit)),
};
