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
  featureService,
  getFeatureByName,
  getFeatureNamesForCategory,
} from "./feature.service";
import { MOCK_FEATURES } from "./mocks/features.mock";
describe("feature HTTP contract", () => {
  it("does not issue a request merely by importing the module", () => {
    expect(api.get).not.toHaveBeenCalled();
  });
  it("loads the catalog and populates synchronous display lookups", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: MOCK_FEATURES } });
    expect(await featureService.getFeatures()).toEqual(MOCK_FEATURES);
    expect(api.get).toHaveBeenCalledWith("/features", { params: undefined });
    expect(getFeatureByName("Parking")?.iconName).toBe("Car");
    expect(getFeatureByName("Unknown")).toBeUndefined();
    expect(getFeatureNamesForCategory("land")).toContain("Registered Title");
  });
  it("passes category filters to the API", async () => {
    const features = MOCK_FEATURES.filter((f) =>
      f.propertyCategories.includes("office"),
    );
    vi.mocked(api.get).mockResolvedValue({ data: { data: features } });
    expect(await featureService.getFeatures("office")).toEqual(features);
    expect(api.get).toHaveBeenCalledWith("/features", {
      params: { category: "office" },
    });
  });
  it("reports failed catalog loads", async () => {
    vi.mocked(api.get).mockRejectedValue(new Error("Offline"));
    await expect(featureService.getFeatures()).rejects.toThrow("Offline");
  });
});
