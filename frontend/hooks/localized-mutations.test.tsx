import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { I18nextProvider } from "react-i18next";
import { toast } from "sonner";
import { createLanguageInstance } from "@/lib/i18n";
import { listingService } from "@/services";
import { makeProperty } from "@/test/fixtures";
import { useUpdateListingStatus } from "./useListings";

vi.mock("@/services", () => ({
  listingService: { updateListingStatus: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
beforeEach(() => {
  vi.clearAllMocks();
});
it.each(["en", "fr"] as const)(
  "localizes mutation feedback in %s without translating the listing title",
  async (language) => {
    const property = makeProperty({
      id: "demo",
      title: "Approved",
      status: "DRAFT",
    });
    vi.mocked(listingService.updateListingStatus).mockResolvedValue(property);
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    const instance = createLanguageInstance(language);
    const { result } = renderHook(() => useUpdateListingStatus(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <I18nextProvider i18n={instance}>{children}</I18nextProvider>
        </QueryClientProvider>
      ),
    });
    act(() => result.current.mutate({ id: property.id, status: "DRAFT" }));
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(toast.success).toHaveBeenCalledWith(
      language === "fr"
        ? "« Approved » a été mis à jour."
        : '"Approved" updated.',
    );
  },
);
