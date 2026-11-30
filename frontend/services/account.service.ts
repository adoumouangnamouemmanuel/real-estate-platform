import { z } from "zod";
import { api } from "@/lib/api";
import {
  accountFormSchema,
  type AccountFormValues,
} from "@/lib/validation/account";

const snapshotSchema = z.object({
  user: z.object({
    id: z.string(),
    fullName: z.string(),
    email: z.email(),
    role: z
      .enum(["USER", "PROPERTY_DEVELOPER", "ADMIN"])
      .transform((role) =>
        role === "PROPERTY_DEVELOPER" ? ("DEVELOPER" as const) : role,
      ),
    developerId: z.string().optional(),
  }),
  provider: accountFormSchema.shape.provider
    .unwrap()
    .extend({
      id: z.string(),
      approvalStatus: z.enum(["PENDING", "APPROVED", "SUSPENDED"]),
      isVerified: z.boolean(),
    })
    .nullable(),
});
const envelope = z.object({ success: z.literal(true), data: snapshotSchema });
export type AccountProfile = z.infer<typeof snapshotSchema>;

export const accountService = {
  getProfile: async (signal?: AbortSignal): Promise<AccountProfile> =>
    envelope.parse(
      (await api.get<unknown>("/account/profile", { signal })).data,
    ).data,
  updateProfile: async (values: AccountFormValues): Promise<AccountProfile> => {
    const { fullName, provider } = accountFormSchema.parse(values);
    return envelope.parse(
      (
        await api.patch<unknown>("/account/profile", {
          fullName,
          ...(provider ? { provider } : {}),
        })
      ).data,
    ).data;
  },
};
