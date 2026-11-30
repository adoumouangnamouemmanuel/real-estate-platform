import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import {
  accountService,
  type AccountProfile,
} from "@/services/account.service";
import { prepareProfileImage } from "@/lib/profile-image";
import { AccountImageUploader } from "./AccountImageUploader";
vi.mock("@/services/account.service", () => ({
  accountService: { uploadImage: vi.fn(), removeImage: vi.fn() },
}));
vi.mock("@/lib/profile-image", () => ({ prepareProfileImage: vi.fn() }));
const profile: AccountProfile = {
  user: {
    id: "u1",
    fullName: "Owner",
    email: "owner@example.test",
    role: "USER",
    avatarUrl: "https://example.test/avatar.webp",
  },
  provider: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.mocked(prepareProfileImage).mockImplementation(async (file) => file);
  vi.mocked(accountService.uploadImage).mockResolvedValue(profile);
  vi.mocked(accountService.removeImage).mockResolvedValue({
    ...profile,
    user: { ...profile.user, avatarUrl: undefined },
  });
});
describe("account image controls", () => {
  it("previews without uploading, then prepares and saves the chosen image", async () => {
    const user = userEvent.setup(),
      saved = vi.fn(),
      busy = vi.fn();
    renderWithQueryClient(
      <AccountImageUploader
        kind="avatar"
        disabled={false}
        onSaved={saved}
        onBusy={busy}
      />,
    );
    const file = new File(["synthetic"], "photo.png", { type: "image/png" });
    await user.upload(
      screen.getByLabelText("Profile photo", { selector: "input" }),
      file,
    );
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(accountService.uploadImage).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Upload image" }));
    await waitFor(() => expect(saved).toHaveBeenCalledWith(profile));
    expect(prepareProfileImage).toHaveBeenCalledWith(file, "avatar", 1, 50, 50);
    expect(accountService.uploadImage).toHaveBeenCalledWith(
      "avatar",
      file,
      expect.any(Function),
    );
    expect(busy).toHaveBeenCalledWith(true);
    expect(busy).toHaveBeenCalledWith(false);
  });
  it("cancels a preview without a server write and releases the local image URL", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(
      <AccountImageUploader
        kind="logo"
        disabled={false}
        onSaved={vi.fn()}
        onBusy={vi.fn()}
      />,
    );
    await user.upload(
      screen.getByLabelText("Company logo", { selector: "input" }),
      new File(["x"], "logo.png", { type: "image/png" }),
    );
    expect(screen.queryByLabelText("Zoom")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview"),
    );
    expect(accountService.uploadImage).not.toHaveBeenCalled();
  });
  it("retains the preview after a failed upload and offers a working retry", async () => {
    const user = userEvent.setup(),
      saved = vi.fn();
    vi.mocked(accountService.uploadImage).mockRejectedValueOnce(
      new Error("Offline"),
    );
    renderWithQueryClient(
      <AccountImageUploader
        kind="avatar"
        disabled={false}
        onSaved={saved}
        onBusy={vi.fn()}
      />,
    );
    await user.upload(
      screen.getByLabelText("Profile photo", { selector: "input" }),
      new File(["x"], "photo.png", { type: "image/png" }),
    );
    await user.click(screen.getByRole("button", { name: "Upload image" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
    expect(saved).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Upload image" }));
    await waitFor(() => expect(saved).toHaveBeenCalledWith(profile));
  });
  it("confirms removal and disables editing when another form change is unsaved", async () => {
    const user = userEvent.setup(),
      saved = vi.fn();
    const { rerender } = renderWithQueryClient(
      <AccountImageUploader
        kind="avatar"
        url={profile.user.avatarUrl}
        disabled
        onSaved={saved}
        onBusy={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Change image" })).toBeDisabled();
    rerender(
      <AccountImageUploader
        kind="avatar"
        url={profile.user.avatarUrl}
        disabled={false}
        onSaved={saved}
        onBusy={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Remove image" }));
    expect(accountService.removeImage).not.toHaveBeenCalled();
    await user.click(
      screen.getAllByRole("button", { name: "Remove image" }).at(-1)!,
    );
    await waitFor(() =>
      expect(accountService.removeImage).toHaveBeenCalledWith("avatar"),
    );
  });
});
