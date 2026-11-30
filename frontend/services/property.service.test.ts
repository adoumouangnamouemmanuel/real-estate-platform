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
import { propertyService } from "./property.service";
import { MOCK_PROPERTIES } from "./mocks/properties.mock";
describe("property HTTP contract", () => {
  it("sends complete filters including zero-valued limits", async () => {
    const data = { items: [], total: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: { data } });
    expect(
      await propertyService.getProperties({
        page: 2,
        pageSize: 5,
        q: "land",
        city: "Accra",
        category: "land",
        listingType: "SALE",
        minPrice: 0,
        maxPrice: 500,
        minBedrooms: 0,
        sort: "price_asc",
      }),
    ).toEqual(data);
    expect(api.get).toHaveBeenCalledWith("/properties", {
      params: {
        page: 2,
        pageSize: 5,
        q: "land",
        city: "Accra",
        category: "land",
        listingType: "SALE",
        minPrice: 0,
        maxPrice: 500,
        minBedrooms: 0,
        sort: "price_asc",
      },
    });
  });
  it("reads a public detail by slug", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: { data: MOCK_PROPERTIES[0] },
    });
    expect(await propertyService.getPropertyBySlug("listing")).toEqual(
      MOCK_PROPERTIES[0],
    );
    expect(api.get).toHaveBeenCalledWith("/properties/listing");
  });
  it("resolves saved ids in requested order and drops only 404 responses", async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: { data: MOCK_PROPERTIES[1] } })
      .mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } })
      .mockResolvedValueOnce({ data: { data: MOCK_PROPERTIES[0] } });
    expect(
      await propertyService.getPropertiesByIds(["p2", "gone", "p1"]),
    ).toEqual([MOCK_PROPERTIES[1], MOCK_PROPERTIES[0]]);
  });
  it("does not disguise network or server failures as removed listings", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Offline"));
    await expect(propertyService.getPropertiesByIds(["p1"])).rejects.toThrow(
      "Offline",
    );
  });
  it("does not request an empty saved list", async () => {
    expect(await propertyService.getPropertiesByIds([])).toEqual([]);
    expect(api.get).not.toHaveBeenCalled();
  });
});
