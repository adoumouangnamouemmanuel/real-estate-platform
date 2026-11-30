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
import { appointmentService } from "./appointment.service";
describe("appointment HTTP contract", () => {
  it("passes date/status/search filters and pagination", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { items: [] } } });
    await appointmentService.getAppointments({
      page: 2,
      pageSize: 5,
      q: "Ama",
      status: "CONFIRMED",
      timeframe: "upcoming",
      sort: "date_desc",
    });
    expect(api.get).toHaveBeenCalledWith("/developers/me/appointments", {
      params: {
        page: 2,
        pageSize: 5,
        q: "Ama",
        status: "CONFIRMED",
        timeframe: "upcoming",
        sort: "date_desc",
      },
    });
  });
  it("uses default pagination and reads detail/count endpoints", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { REQUESTED: 1 } } });
    await appointmentService.getAppointments();
    await appointmentService.getAppointment("a1");
    expect(await appointmentService.getStatusCounts()).toEqual({
      REQUESTED: 1,
    });
    expect(api.get).toHaveBeenCalledWith("/developers/me/appointments", {
      params: { page: 1, pageSize: 10 },
    });
    expect(api.get).toHaveBeenCalledWith("/developers/me/appointments/a1");
    expect(api.get).toHaveBeenCalledWith("/developers/me/appointments/counts");
  });
  it.each([
    [
      () => appointmentService.updateStatus("a1", "CONFIRMED"),
      "/developers/me/appointments/a1/status",
      { status: "CONFIRMED" },
    ],
    [
      () => appointmentService.reschedule("a1", "2030-01-01T12:00:00Z"),
      "/developers/me/appointments/a1/reschedule",
      { scheduledFor: "2030-01-01T12:00:00Z" },
    ],
    [
      () => appointmentService.bulkUpdateStatus(["a1"], "CANCELLED"),
      "/developers/me/appointments/bulk-status",
      { ids: ["a1"], status: "CANCELLED" },
    ],
  ] as const)(
    "unwraps mutations and preserves requested changes",
    async (call, path, body) => {
      const data = { id: "a1" };
      vi.mocked(api.patch).mockResolvedValue({ data: { data } });
      expect(await call()).toEqual(data);
      expect(api.patch).toHaveBeenCalledWith(path, body);
    },
  );
  it("does not hide transition errors", async () => {
    vi.mocked(api.patch).mockRejectedValue(new Error("Conflict"));
    await expect(
      appointmentService.updateStatus("a1", "COMPLETED"),
    ).rejects.toThrow("Conflict");
  });
});
