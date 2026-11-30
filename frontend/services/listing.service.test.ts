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
  listingService,
  canDeleteListing,
  getAvailableTransitions,
  isPubliclyVisible,
  PUBLICLY_VISIBLE_STATUSES,
} from "./listing.service";
import type { PropertyStatus } from "@/types";
describe("listing HTTP contract", () => {
  it("sends filters and pagination without dropping values", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { data: { items: [], total: 0 } },
    });
    await listingService.getListings({
      page: 2,
      pageSize: 5,
      q: "Accra",
      category: "house",
      listingType: "RENT",
      status: "DRAFT",
      sort: "price_asc",
    });
    expect(api.get).toHaveBeenCalledWith("/developers/me/listings", {
      params: {
        page: 2,
        pageSize: 5,
        q: "Accra",
        category: "house",
        listingType: "RENT",
        status: "DRAFT",
        sort: "price_asc",
      },
    });
  });
  it.each([
    [
      "create",
      () => listingService.createListing({ title: "Draft" }),
      "post",
      "/developers/me/listings",
      { title: "Draft" },
    ],
    [
      "edit",
      () => listingService.updateListing("p1", { price: 5000 }),
      "patch",
      "/developers/me/listings/p1",
      { price: 5000 },
    ],
    [
      "status",
      () => listingService.updateListingStatus("p1", "ACTIVE"),
      "patch",
      "/developers/me/listings/p1/status",
      { status: "ACTIVE" },
    ],
    [
      "bulk status",
      () => listingService.bulkUpdateStatus(["p1"], "SOLD"),
      "patch",
      "/developers/me/listings/bulk-status",
      { ids: ["p1"], status: "SOLD" },
    ],
    [
      "bulk delete",
      () => listingService.bulkDelete(["p1"]),
      "post",
      "/developers/me/listings/bulk-delete",
      { ids: ["p1"] },
    ],
  ] as const)(
    "unwraps %s response and sends the exact body",
    async (_name, call, method, path, body) => {
      const payload = { id: "p1" };
      vi.mocked(api[method]).mockResolvedValue({ data: { data: payload } });
      expect(await call()).toEqual(payload);
      expect(api[method]).toHaveBeenCalledWith(path, body);
    },
  );
  it("reads editor and counts endpoints", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { DRAFT: 2 } } });
    expect(await listingService.getStatusCounts()).toEqual({ DRAFT: 2 });
    await listingService.getListingForEdit("p1");
    expect(api.get).toHaveBeenCalledWith("/developers/me/listings/counts");
    expect(api.get).toHaveBeenCalledWith("/developers/me/listings/p1");
  });
  it("deletes by id and propagates server failures", async () => {
    vi.mocked(api.delete).mockResolvedValue({});
    await listingService.deleteListing("p1");
    expect(api.delete).toHaveBeenCalledWith("/developers/me/listings/p1");
    vi.mocked(api.patch).mockRejectedValue(new Error("Forbidden"));
    await expect(
      listingService.updateListing("p1", { title: "Other" }),
    ).rejects.toThrow("Forbidden");
  });
});
describe("status transitions", () => {
  it("DRAFT can only publish", () => {
    expect(getAvailableTransitions("DRAFT")).toEqual([
      { target: "ACTIVE", label: "Publish" },
    ]);
  });

  it("SOLD is terminal", () => {
    expect(getAvailableTransitions("SOLD")).toEqual([]);
  });

  it("only DRAFT and SUSPENDED are deletable", () => {
    expect(canDeleteListing("DRAFT")).toBe(true);
    expect(canDeleteListing("SUSPENDED")).toBe(true);
    expect(canDeleteListing("ACTIVE")).toBe(false);
    expect(canDeleteListing("RESERVED")).toBe(false);
    expect(canDeleteListing("SOLD")).toBe(false);
  });
});

describe("isPubliclyVisible", () => {
  it("is true only for ACTIVE", () => {
    expect(isPubliclyVisible("ACTIVE")).toBe(true);
  });

  it("is false for a DRAFT, which has no public page by design", () => {
    expect(isPubliclyVisible("DRAFT")).toBe(false);
  });

  it.each(["SUSPENDED", "SOLD", "RESERVED"] as const)(
    "is false for %s",
    (status) => {
      expect(isPubliclyVisible(status)).toBe(false);
    },
  );

  it("covers every PropertyStatus, so a new status can't default to public", () => {
    const allStatuses: PropertyStatus[] = [
      "ACTIVE",
      "RESERVED",
      "SOLD",
      "DRAFT",
      "SUSPENDED",
    ];
    for (const status of allStatuses) {
      expect(typeof isPubliclyVisible(status)).toBe("boolean");
    }
    expect(PUBLICLY_VISIBLE_STATUSES.size).toBe(1);
  });
});
