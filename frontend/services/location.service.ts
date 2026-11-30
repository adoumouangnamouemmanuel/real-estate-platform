import { z } from "zod";
import { api } from "@/lib/api";

const locationSchema = z.object({
  id: z.string(),
  name: z.string(),
  countryCode: z.enum(["BF", "GH", "CM"]).nullable().optional(),
  districts: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type SearchLocation = z.infer<typeof locationSchema>;

export const locationService = {
  async getLocations(signal?: AbortSignal): Promise<SearchLocation[]> {
    const response = await api.get<unknown>("/locations", { signal });
    return z
      .object({ success: z.literal(true), data: z.array(locationSchema) })
      .parse(response.data).data;
  },
};
