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
    expect(await dashboardService.getDashboard()).toBe(snapshot);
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
