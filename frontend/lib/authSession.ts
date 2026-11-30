import { z } from "zod";
const rawSession = z.object({
  accessToken: z.string().min(1),
  user: z.object({
    id: z.string(),
    fullName: z.string().nullable(),
    email: z.string(),
    role: z.enum(["USER", "PROPERTY_DEVELOPER", "DEVELOPER", "ADMIN"]),
    developerId: z.string().optional(),
    avatarUrl: z.string().optional(),
  }),
});
export function parseAuthSession(value: unknown) {
  const session = rawSession.parse(value);
  return {
    ...session,
    user: {
      ...session.user,
      fullName: session.user.fullName ?? "",
      role:
        session.user.role === "PROPERTY_DEVELOPER"
          ? ("DEVELOPER" as const)
          : session.user.role,
    },
  };
}
