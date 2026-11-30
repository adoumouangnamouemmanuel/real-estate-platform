import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import { platformService } from "@/services/platform.service";
import { api } from "@/lib/api";
import { ViewingRequestForm } from "./ViewingRequestForm";
vi.mock("@/services/platform.service", () => ({
  platformService: { getCapabilities: vi.fn() },
}));
beforeEach(() => {
  vi.mocked(platformService.getCapabilities).mockResolvedValue({
    viewingRequests: true,
    passwordRecovery: true,
    maxUploadBytes: 3145728,
  });
});
afterEach(() => vi.restoreAllMocks());
describe("ViewingRequestForm", () => {
  it("disables the request workflow when email acknowledgment is unavailable", async () => {
    vi.mocked(platformService.getCapabilities).mockResolvedValue({
      viewingRequests: false,
      passwordRecovery: false,
      maxUploadBytes: 3145728,
    });
    renderWithQueryClient(<ViewingRequestForm propertyId="p1" />);
    expect(
      await screen.findByText(/Viewing requests are temporarily unavailable/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Request viewing" }),
    ).not.toBeInTheDocument();
  });
  it("offers retry when availability cannot be checked", async () => {
    vi.mocked(platformService.getCapabilities)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({
        viewingRequests: true,
        passwordRecovery: true,
        maxUploadBytes: 3145728,
      });
    renderWithQueryClient(<ViewingRequestForm propertyId="p1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
    expect(await screen.findByLabelText("Your name")).toBeInTheDocument();
  });
  it("retains the idempotency key for a retry of an unchanged viewing request", async () => {
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValueOnce(new Error("Temporary connection failure"))
      .mockResolvedValueOnce({ data: { success: true } });
    renderWithQueryClient(<ViewingRequestForm propertyId="p1" />);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Your name"), "Guest");
    await user.type(screen.getByLabelText("Email"), "guest@example.test");
    fireEvent.change(screen.getByLabelText("Preferred date and time"), {
      target: { value: "2026-12-01T12:00" },
    });
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: "Request viewing" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Temporary connection failure",
    );
    await user.click(screen.getByRole("button", { name: "Request viewing" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[0][2]?.headers?.["Idempotency-Key"]).toBe(
      post.mock.calls[1][2]?.headers?.["Idempotency-Key"],
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Viewing requested",
    );
  });
});
