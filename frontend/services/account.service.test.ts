import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api";
import { accountFormSchema } from "@/lib/validation/account";
import { accountService } from "./account.service";

vi.mock("@/lib/api", () => ({ api: { get: vi.fn(), patch: vi.fn() } }));
const provider = {
  id: "provider-1",
  revision: "2026-11-30T10:00:00.000Z",
  businessName: "Example provider",
  city: "Accra",
  bio: "Company biography",
  whatsappNumber: "+233200000000",
  phoneNumber: "",
  address: "",
  yearsOfExperience: null,
  specialization: "",
  languagesSpoken: "",
  contactConsent: true,
  approvalStatus: "APPROVED",
  isVerified: true,
};
const snapshot = {
  success: true,
  data: {
    user: {
      id: "user-1",
      fullName: "Example Owner",
      email: "owner@example.test",
      role: "PROPERTY_DEVELOPER",
      developerId: provider.id,
    },
    provider,
  },
};
beforeEach(() => vi.clearAllMocks());
describe("accountService", () => {
  it("validates private responses, normalizes the role and forwards cancellation", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: snapshot });
    const signal = new AbortController().signal;
    expect((await accountService.getProfile(signal)).user.role).toBe(
      "DEVELOPER",
    );
    expect(api.get).toHaveBeenCalledWith("/account/profile", { signal });
  });
  it("sends only editable profile fields and the revision", async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: snapshot });
    const values = accountFormSchema.parse({
      fullName: "Example Owner",
      provider,
    });
    await accountService.updateProfile(values);
    expect(api.patch).toHaveBeenCalledWith("/account/profile", values);
    expect(values.provider).not.toHaveProperty("isVerified");
    expect(values.provider).not.toHaveProperty("approvalStatus");
    expect(values.provider).not.toHaveProperty("id");
  });
  it("omits provider fields for a personal account", async () => {
    vi.mocked(api.patch).mockResolvedValue({
      data: {
        success: true,
        data: {
          ...snapshot.data,
          provider: null,
          user: { ...snapshot.data.user, role: "USER" },
        },
      },
    });
    await accountService.updateProfile({
      fullName: "A seeker",
      provider: null,
    });
    expect(api.patch).toHaveBeenCalledWith("/account/profile", {
      fullName: "A seeker",
    });
  });
  it("rejects malformed responses and invalid values before sending a mutation", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        success: true,
        data: { user: { ...snapshot.data.user, role: "ROOT" }, provider },
      },
    });
    await expect(accountService.getProfile()).rejects.toThrow();
    await expect(
      accountService.updateProfile({ fullName: "", provider: null }),
    ).rejects.toThrow();
    expect(api.patch).not.toHaveBeenCalled();
  });
});
