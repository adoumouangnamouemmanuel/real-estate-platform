import { z } from "zod";
import { api } from "@/lib/api";
const capabilities = z.object({
  success: z.literal(true),
  data: z.object({
    viewingRequests: z.boolean(),
    passwordRecovery: z.boolean(),
    maxUploadBytes: z.number().int().positive(),
  }),
});
export const platformService = {
  getCapabilities: async () =>
    capabilities.parse((await api.get("/capabilities")).data).data,
};
