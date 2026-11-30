import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import { useAuthStore } from "@/store/authStore";
import {
  accountService,
  type AccountProfile,
} from "@/services/account.service";
import { AccountProfileView } from "./AccountProfileView";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/account.service", () => ({
  accountService: { getProfile: vi.fn(), updateProfile: vi.fn() },
}));
const profile: AccountProfile = {
  user: {
    id: "u-profile",
    fullName: "Profile Owner",
    email: "owner@example.test",
    role: "DEVELOPER",
    developerId: "dev-profile",
  },
  provider: {
    id: "dev-profile",
    revision: "2026-11-30T10:00:00.000Z",
    businessName: "Profile Company",
    city: "Accra",
    bio: "Company information",
    whatsappNumber: "+233200000000",
    phoneNumber: "",
    address: "",
    yearsOfExperience: null,
    specialization: "",
    languagesSpoken: "",
    approvalStatus: "APPROVED",
    isVerified: true,
    contactConsent: true,
  },
};
beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({
    user: profile.user,
    accessToken: "synthetic-profile",
    isAuthenticated: true,
    isBootstrapping: false,
  });
  vi.mocked(accountService.getProfile).mockResolvedValue(
    structuredClone(profile),
  );
});
describe("AccountProfileView", () => {
  it("lets a legacy account supply a missing display name", async () => {
    vi.mocked(accountService.getProfile).mockResolvedValue({
      user: { ...profile.user, fullName: "", role: "USER" },
      provider: null,
    });
    renderWithQueryClient(<AccountProfileView />);
    expect(await screen.findByLabelText("Full name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
  });
  it("saves a display name, refreshes identity and keeps the sign-in email immutable", async () => {
    const updated = {
      ...structuredClone(profile),
      user: { ...profile.user, fullName: "Updated Owner" },
    };
    vi.mocked(accountService.updateProfile).mockImplementation(async () => {
      vi.mocked(accountService.getProfile).mockResolvedValue(updated);
      return updated;
    });
    const user = userEvent.setup();
    renderWithQueryClient(<AccountProfileView />);
    const input = await screen.findByLabelText("Full name");
    expect(screen.getByLabelText("Email")).toHaveAttribute("readonly");
    await user.clear(input);
    await user.type(input, "Updated Owner");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(useAuthStore.getState().user?.fullName).toBe("Updated Owner"),
    );
    expect(accountService.updateProfile).toHaveBeenCalledWith(
      expect.objectContaining({ fullName: "Updated Owner" }),
      expect.anything(),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Save profile" }),
      ).toBeDisabled(),
    );
  });
  it("validates contact fields and leaves unsaved values intact after a conflict", async () => {
    const user = userEvent.setup();
    vi.mocked(accountService.updateProfile).mockRejectedValue(
      new Error("This profile changed. Reload before saving again."),
    );
    renderWithQueryClient(<AccountProfileView />);
    const phone = await screen.findByLabelText(
      "WhatsApp number with country code",
    );
    await user.clear(phone);
    await user.type(phone, "invalid");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText(/Enter a WhatsApp number/)).toBeVisible();
    expect(accountService.updateProfile).not.toHaveBeenCalled();
    await user.clear(phone);
    await user.type(phone, "+233200000001");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(
      await screen.findByText(
        "This profile changed. Reload before saving again.",
      ),
    ).toBeVisible();
    expect(phone).toHaveValue("+233200000001");
  });
  it("guards internal links and cancellation without losing typed values", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<AccountProfileView />);
    const name = await screen.findByLabelText("Full name");
    await user.type(name, " edited");
    await user.click(screen.getByRole("link", { name: "View public profile" }));
    expect(await screen.findByRole("dialog")).toBeVisible();
    expect(push).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Stay" }));
    expect(name).toHaveValue("Profile Owner edited");
    await user.click(screen.getByRole("link", { name: "View public profile" }));
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(push).toHaveBeenCalledWith("/developers/dev-profile");
  });
  it("offers retry on a read error and shows no business form for a seeker", async () => {
    vi.mocked(accountService.getProfile).mockRejectedValueOnce(
      new Error("Offline"),
    );
    vi.mocked(accountService.getProfile).mockResolvedValue({
      user: { ...profile.user, role: "USER" },
      provider: null,
    });
    renderWithQueryClient(<AccountProfileView />);
    expect(
      await screen.findByText("Couldn't load your profile."),
    ).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByLabelText("Full name")).toBeVisible();
    expect(screen.queryByLabelText("Business name")).not.toBeInTheDocument();
  });
});
