import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
vi.mock("@/lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    put: vi.fn(),
  },
}));
beforeEach(() => vi.resetAllMocks());
import { dashboardService } from "./dashboard.service";
const snapshot = {
  summary: { name: "Provider" },
  metrics: { totalListings: 3 },
  recentListings: [{ id: "p1" }, { id: "p2" }],
  appointmentOverview: { today: 1 },
  actionNeeded: [],
  recentNotifications: [{ id: "n1" }],
  recentActivity: [{ id: "h1" }],
};
describe("dashboard HTTP contract", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: snapshot } });
  });
  it("unwraps one server aggregate without fabricating data", async () => {
    expect(await dashboardService.getDashboard()).toEqual(snapshot);
    expect(api.get).toHaveBeenCalledWith("/developers/me/dashboard");
    expect(await dashboardService.getMetrics()).not.toHaveProperty(
      "totalPropertyViews",
    );
  });
  it("selects summary, portfolio, activity, and notification slices", async () => {
    expect(await dashboardService.getSummary()).toEqual(snapshot.summary);
    expect(await dashboardService.getRecentListings(1)).toEqual([{ id: "p1" }]);
    expect(await dashboardService.getAppointmentOverview()).toEqual(
      snapshot.appointmentOverview,
    );
    expect(await dashboardService.getActionNeeded()).toEqual([]);
    expect(await dashboardService.getNotifications()).toEqual(
      snapshot.recentNotifications,
    );
    expect(await dashboardService.getActivity()).toEqual(
      snapshot.recentActivity,
    );
  });
  it("propagates errors instead of returning demo data", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Unavailable"));
    await expect(dashboardService.getMetrics()).rejects.toThrow("Unavailable");
  });
});

it("normalizes the API pending-request action while preserving its real count and link", async () => {
  const action = {
    type: "PENDING_REQUESTS",
    severity: "medium",
    title: "2 pending viewing requests",
    description: "Property seekers are waiting for a response.",
    count: 2,
    href: "/appointments?status=REQUESTED",
  };
  vi.mocked(api.get).mockResolvedValue({
    data: { data: { ...snapshot, actionNeeded: [action] } },
  });
  expect(await dashboardService.getActionNeeded()).toEqual([
    { ...action, type: "NEW_APPOINTMENT_REQUESTS" },
  ]);
});
it("rejects unsupported API action types before they reach the dashboard renderer", async () => {
  vi.mocked(api.get).mockResolvedValue({
    data: {
      data: {
        ...snapshot,
        actionNeeded: [
          {
            type: "UNSUPPORTED",
            severity: "medium",
            title: "Attention",
            description: "Action",
            count: 1,
            href: "/appointments",
          },
        ],
      },
    },
  });
  await expect(dashboardService.getDashboard()).rejects.toThrow();
});
it("rejects invalid action counts and external navigation targets", async () => {
  const action = {
    type: "OVERDUE_APPOINTMENTS",
    severity: "high",
    title: "Overdue",
    description: "Action",
    count: 1,
    href: "/appointments",
  };
  for (const patch of [
    { count: -1 },
    { href: "//other.example" },
    { href: "javascript:alert(1)" },
  ]) {
    vi.mocked(api.get).mockResolvedValue({
      data: { data: { ...snapshot, actionNeeded: [{ ...action, ...patch }] } },
    });
    await expect(dashboardService.getActionNeeded()).rejects.toThrow();
  }
});
