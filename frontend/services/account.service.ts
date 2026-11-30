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
    avatarUrl: z.string().optional(),
  }),
  provider: accountFormSchema.shape.provider
    .unwrap()
    .extend({
      id: z.string(),
      logoUrl: z.string().optional(),
      approvalStatus: z.enum(["PENDING", "APPROVED", "SUSPENDED"]),
      isVerified: z.boolean(),
    })
    .nullable(),
});
const envelope = z.object({ success: z.literal(true), data: snapshotSchema });
export type AccountProfile = z.infer<typeof snapshotSchema>;

export const accountService = {
  uploadImage: async (
    kind: "avatar" | "logo",
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<AccountProfile> => {
    const body = new FormData();
    body.append("file", file);
    return envelope.parse(
      (
        await api.post<unknown>(`/account/images/${kind}`, body, {
          onUploadProgress: (event) => {
            if (event.total)
              onProgress?.(Math.round((event.loaded * 100) / event.total));
          },
        })
      ).data,
    ).data;
  },
  removeImage: async (kind: "avatar" | "logo"): Promise<AccountProfile> =>
    envelope.parse((await api.delete<unknown>(`/account/images/${kind}`)).data)
      .data,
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
