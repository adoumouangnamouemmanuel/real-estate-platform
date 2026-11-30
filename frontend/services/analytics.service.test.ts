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
import { analyticsService } from "./analytics.service";
describe("analytics HTTP contract", () => {
  it.each(["7d", "30d", "90d"] as const)(
    "requests %s without recalculating server metrics",
    async (period) => {
      const snapshot = { period, portfolio: { totalListings: 12 } };
      vi.mocked(api.get).mockResolvedValue({ data: { data: snapshot } });
      expect(await analyticsService.getSnapshot(period)).toBe(snapshot);
      expect(api.get).toHaveBeenCalledWith("/developers/me/analytics", {
        params: { period },
      });
    },
  );
  it("defaults to 30 days", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: {} } });
    await analyticsService.getSnapshot();
    expect(api.get).toHaveBeenCalledWith("/developers/me/analytics", {
      params: { period: "30d" },
    });
  });
  it("surfaces API failures", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Unavailable"));
    await expect(analyticsService.getSnapshot()).rejects.toThrow("Unavailable");
  });
});
