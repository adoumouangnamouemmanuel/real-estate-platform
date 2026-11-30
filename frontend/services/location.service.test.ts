import { beforeEach, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { locationService } from "./location.service";
vi.mock("@/lib/api", () => ({ api: { get: vi.fn() } }));
beforeEach(() => vi.resetAllMocks());
it("validates cities and neighborhoods from the live location contract", async () => {
  const locations = [
    {
      id: "city-1",
      name: "Accra",
      districts: [{ id: "district-1", name: "Osu" }],
    },
  ];
  vi.mocked(api.get).mockResolvedValue({
    data: { success: true, data: locations },
  });
  const signal = new AbortController().signal;
  expect(await locationService.getLocations(signal)).toEqual(locations);
  expect(api.get).toHaveBeenCalledWith("/locations", { signal });
});
it("rejects malformed location responses instead of rendering untrusted shapes", async () => {
  vi.mocked(api.get).mockResolvedValue({
    data: {
      success: true,
      data: [{ id: "city-1", name: "Accra", districts: "invalid" }],
    },
  });
  await expect(locationService.getLocations()).rejects.toThrow();
});
it("propagates failures so the search can offer a retry", async () => {
  vi.mocked(api.get).mockRejectedValue(new Error("Offline"));
  await expect(locationService.getLocations()).rejects.toThrow("Offline");
});
