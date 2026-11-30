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
import {
  notificationService,
  NOTIFICATION_CATEGORY,
} from "./notification.service";
describe("notification HTTP contract", () => {
  it("passes filters and unwraps the inbox", async () => {
    const data = { items: [], total: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: { data } });
    expect(
      await notificationService.getNotifications({
        page: 2,
        pageSize: 5,
        status: "UNREAD",
        category: "APPOINTMENT",
        sort: "date_asc",
      }),
    ).toEqual(data);
    expect(api.get).toHaveBeenCalledWith("/developers/me/notifications", {
      params: {
        page: 2,
        pageSize: 5,
        status: "UNREAD",
        category: "APPOINTMENT",
        sort: "date_asc",
      },
    });
  });
  it("reads numeric unread count", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: 3 } });
    expect(await notificationService.getUnreadCount()).toBe(3);
    expect(api.get).toHaveBeenCalledWith(
      "/developers/me/notifications/unread-count",
    );
  });
  it("marks individual and all notifications read", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: { data: { updated: ["n1"] } },
    });
    await notificationService.markAsRead("n1");
    expect(await notificationService.markAllAsRead()).toEqual({
      updated: ["n1"],
    });
    expect(api.patch).toHaveBeenCalledWith(
      "/developers/me/notifications/n1/read",
    );
    expect(api.patch).toHaveBeenCalledWith(
      "/developers/me/notifications/read-all",
    );
  });
  it("keeps errors visible", async () => {
    vi.mocked(api.patch).mockRejectedValue(new Error("Forbidden"));
    await expect(notificationService.markAsRead("other")).rejects.toThrow(
      "Forbidden",
    );
  });
  it("classifies actual domain events", () => {
    expect(NOTIFICATION_CATEGORY.APPOINTMENT_REQUESTED).toBe("APPOINTMENT");
    expect(NOTIFICATION_CATEGORY.LISTING_PUBLISHED).toBe("LISTING");
  });
});
