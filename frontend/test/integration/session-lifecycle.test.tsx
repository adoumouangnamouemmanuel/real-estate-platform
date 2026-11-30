import axios, { AxiosError, AxiosHeaders } from "axios";
import i18n from "@/lib/i18n";
import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RequireAuth } from "@/components/auth/RequireAuth";
import { NavbarAuthSection } from "@/components/layout/NavbarAuthSection";
import { useAuthBootstrap } from "@/hooks/useAuthBootstrap";
import { useAuthStore } from "@/store/authStore";

const replace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

const refresh = vi.spyOn(axios, "post");

/** Mirrors app/providers.tsx calling useAuthBootstrap once at the app root. */
function AppRoot({ children }: { children: React.ReactNode }) {
  useAuthBootstrap();
  return <>{children}</>;
}

describe("Session lifecycle (real store + real hooks, no mocked selectors)", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
    replace.mockClear();
    refresh.mockReset();
    useAuthStore.setState({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isBootstrapping: true,
      bootstrapError: false,
      authRevision: 0,
    });
  });

  it("restores a session end-to-end: bootstrap resolves, Navbar updates, protected content renders", async () => {
    refresh.mockResolvedValue({
      data: {
        data: {
          user: {
            id: "u1",
            fullName: "Ama Boateng",
            email: "demo@byte.africa",
            role: "DEVELOPER",
          },
          accessToken: "restored-token",
        },
      },
    });

    render(
      <AppRoot>
        <NavbarAuthSection />
        <RequireAuth role="DEVELOPER">
          <p>Dashboard content</p>
        </RequireAuth>
      </AppRoot>,
    );

    // Before bootstrap resolves, the guarded route shows its loading state —
    // the protected content isn't in the DOM at all yet, not just hidden.
    expect(screen.queryByText("Dashboard content")).not.toBeInTheDocument();

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Account menu for Ama Boateng" }),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText("Dashboard content")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("leaves the user anonymous when the refresh cookie is invalid/absent — no crash, no infinite spinner", async () => {
    refresh.mockRejectedValue(
      new AxiosError(
        "No refresh cookie",
        "ERR_BAD_REQUEST",
        undefined,
        undefined,
        {
          status: 401,
          statusText: "Unauthorized",
          data: {},
          headers: new AxiosHeaders(),
          config: { headers: new AxiosHeaders() },
        },
      ),
    );

    render(
      <AppRoot>
        <NavbarAuthSection />
      </AppRoot>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /log in|sign in/i }),
      ).toBeInTheDocument(),
    );
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it("clears the session on logout after a successful restore", async () => {
    refresh.mockResolvedValue({
      data: {
        data: {
          user: {
            id: "u1",
            fullName: "Ama Boateng",
            email: "demo@byte.africa",
            role: "USER",
          },
          accessToken: "restored-token",
        },
      },
    });

    render(
      <AppRoot>
        <NavbarAuthSection />
      </AppRoot>,
    );

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Account menu for Ama Boateng" }),
      ).toBeInTheDocument(),
    );

    // useAuth().logout() (exercised via the button click in NavbarAuthSection's
    // own unit tests) always ends by calling clearAuth() on the store — this
    // test isolates that this state transition alone correctly propagates back
    // out to every subscribed component, independent of the click handler.
    act(() => useAuthStore.getState().clearAuth());

    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /log in|sign in/i }),
      ).toBeInTheDocument(),
    );
  });
});
