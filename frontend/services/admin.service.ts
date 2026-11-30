import { z } from "zod";
import { api } from "@/lib/api";

const providerStatus = z.enum(["PENDING", "APPROVED", "SUSPENDED"]);
const listingStatus = z.enum([
  "DRAFT",
  "ACTIVE",
  "RESERVED",
  "SOLD",
  "SUSPENDED",
]);
const reportStatus = z.enum(["OPEN", "UNDER_REVIEW", "RESOLVED", "DISMISSED"]);
const provider = z.object({
  id: z.string(),
  businessName: z.string().nullable(),
  city: z.string(),
  approvalStatus: providerStatus,
  isVerified: z.boolean(),
  phoneNumber: z.string(),
  whatsappNumber: z.string(),
  contactConsent: z.boolean(),
  createdAt: z.string(),
  verifiedSince: z.string().nullable(),
  user: z.object({
    email: z.email(),
    fullName: z.string().nullable(),
    disabledAt: z.string().nullable(),
  }),
  _count: z.object({ properties: z.number().int().nonnegative() }),
});
const listing = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  city: z.string(),
  category: z.string(),
  price: z.number(),
  currency: z.string().nullable().optional(),
  status: listingStatus,
  updatedAt: z.string(),
  media: z.array(
    z.object({ url: z.string(), publicId: z.string(), order: z.number() }),
  ),
  provider: z.object({
    id: z.string(),
    businessName: z.string().nullable(),
    approvalStatus: z.string(),
    user: z.object({ email: z.email() }),
  }),
});
const report = z.object({
  id: z.string(),
  targetId: z.string(),
  targetType: z.enum(["PROPERTY", "PROPERTY_DEVELOPER"]),
  reason: z.string(),
  description: z.string().nullable(),
  status: reportStatus,
  createdAt: z.string(),
});
const audit = z.object({
  id: z.string(),
  actorId: z.string().nullable(),
  targetId: z.string(),
  action: z.string(),
  reason: z.string(),
  createdAt: z.string(),
});
const summary = z.object({
  providers: z.number(),
  pendingProviders: z.number(),
  verifiedProviders: z.number(),
  listings: z.number(),
  publicListings: z.number(),
  openReports: z.number(),
});
const envelope = <T extends z.ZodType>(data: T) =>
  z.object({ success: z.literal(true), data });
const page = <T extends z.ZodType>(item: T) =>
  envelope(
    z.object({
      items: z.array(item),
      total: z.number(),
      page: z.number(),
      pageSize: z.number(),
      totalPages: z.number(),
    }),
  );
export type AdminProvider = z.infer<typeof provider>;
export type AdminListing = z.infer<typeof listing>;
export type AdminReport = z.infer<typeof report>;
export type AdminAudit = z.infer<typeof audit>;
export type AdminSummary = z.infer<typeof summary>;
export interface AdminParams {
  page?: number;
  pageSize?: number;
  q?: string;
  status?: string;
}
export type AdminAction =
  | {
      kind: "provider";
      id: string;
      name: string;
      approvalStatus: z.infer<typeof providerStatus>;
    }
  | { kind: "verification"; id: string; name: string; isVerified: boolean }
  | { kind: "listing"; id: string; name: string; status: "DRAFT" | "SUSPENDED" }
  | {
      kind: "report";
      id: string;
      name: string;
      status: "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";
    };
export type AdminInspection = { kind: "listing" | "provider"; id: string };

export const adminService = {
  summary: async () =>
    envelope(summary).parse((await api.get("/admin/summary")).data).data,
  providers: async (params: AdminParams) =>
    page(provider).parse((await api.get("/admin/developers", { params })).data)
      .data,
  listings: async (params: AdminParams) =>
    page(listing).parse((await api.get("/admin/listings", { params })).data)
      .data,
  reports: async (params: AdminParams) =>
    page(report).parse((await api.get("/admin/reports", { params })).data).data,
  audit: async (params: AdminParams) =>
    page(audit).parse((await api.get("/admin/audit", { params })).data).data,
  provider: async (id: string) =>
    envelope(provider).parse(
      (await api.get("/admin/developers/" + encodeURIComponent(id))).data,
    ).data,
  listing: async (id: string) =>
    envelope(
      listing.extend({
        address: z.string(),
        publicHref: z.string().startsWith("/properties/").nullable(),
      }),
    ).parse((await api.get("/admin/listings/" + encodeURIComponent(id))).data)
      .data,
  review: async (action: AdminAction, reason: string) => {
    const note = z.string().trim().min(5).max(1000).parse(reason);
    if (action.kind === "provider")
      await api.patch("/admin/developers/" + encodeURIComponent(action.id), {
        approvalStatus: action.approvalStatus,
        reason: note,
      });
    else if (action.kind === "verification")
      await api.patch("/admin/developers/" + encodeURIComponent(action.id), {
        isVerified: action.isVerified,
        reason: note,
      });
    else if (action.kind === "listing")
      await api.patch("/admin/listings/" + encodeURIComponent(action.id), {
        status: action.status,
        reason: note,
      });
    else
      await api.patch("/admin/reports/" + encodeURIComponent(action.id), {
        status: action.status,
        reason: note,
      });
  },
};
