import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider } from "react-i18next";
import { createLanguageInstance } from "@/lib/i18n";
import { adminService } from "@/services/admin.service";
import { AdminActionDialog } from "./AdminActionDialog";

vi.mock("@/services/admin.service", () => ({
  adminService: { review: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
const action = {
  kind: "provider",
  id: "provider-a",
  name: "Demo provider",
  approvalStatus: "APPROVED",
} as const;
beforeEach(() => {
  vi.mocked(adminService.review).mockReset();
});

describe.each(["en", "fr"] as const)(
  "administrator review in %s",
  (language) => {
    const copy =
      language === "fr"
        ? {
            title: "Approuver le prestataire",
            reason: "Motif de la décision",
            confirm: "Confirmer la décision",
          }
        : {
            title: "Approve provider",
            reason: "Decision reason",
            confirm: "Confirm decision",
          };
    function mount(onClose = vi.fn()) {
      const client = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
      });
      render(
        <QueryClientProvider client={client}>
          <I18nextProvider i18n={createLanguageInstance(language)}>
            <AdminActionDialog action={action} onClose={onClose} />
          </I18nextProvider>
        </QueryClientProvider>,
      );
      return onClose;
    }
    it("requires a reason, prevents duplicate submission and submits the selected record", async () => {
      let complete: () => void = () => {};
      vi.mocked(adminService.review).mockImplementation(
        () =>
          new Promise<void>((resolve) => {
            complete = resolve;
          }),
      );
      const close = mount(),
        user = userEvent.setup();
      expect(
        screen.getByRole("dialog", { name: copy.title }),
      ).toBeInTheDocument();
      const confirm = screen.getByRole("button", { name: copy.confirm });
      expect(confirm).toBeDisabled();
      await user.type(
        screen.getByLabelText(copy.reason),
        "Reviewed demo evidence",
      );
      await user.click(confirm);
      expect(confirm).toBeDisabled();
      expect(adminService.review).toHaveBeenCalledExactlyOnceWith(
        action,
        "Reviewed demo evidence",
      );
      complete();
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
    });
    it("keeps the decision reason after a failed request and supports retry", async () => {
      vi.mocked(adminService.review)
        .mockRejectedValueOnce(
          new Error("Something went wrong. Please try again."),
        )
        .mockResolvedValueOnce(undefined);
      const close = mount(),
        user = userEvent.setup();
      await user.type(
        screen.getByLabelText(copy.reason),
        "Reviewed private reference",
      );
      await user.click(screen.getByRole("button", { name: copy.confirm }));
      expect(await screen.findByRole("alert")).toBeVisible();
      expect(close).not.toHaveBeenCalled();
      expect(screen.getByLabelText(copy.reason)).toHaveValue(
        "Reviewed private reference",
      );
      await user.click(screen.getByRole("button", { name: copy.confirm }));
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
      expect(adminService.review).toHaveBeenCalledTimes(2);
    });
  },
);
