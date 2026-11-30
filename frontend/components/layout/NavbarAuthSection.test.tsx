import i18n from "@/lib/i18n";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authService } from "@/services";
import { useAuthStore } from "@/store/authStore";

import { NavbarAuthSection } from "./NavbarAuthSection";

vi.mock("@/services", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services")>();
  return { ...actual, authService: { logout: vi.fn() } };
});

const logout = vi.mocked(authService.logout);

beforeEach(async () => {
  document.cookie = "lumavok-language=fr; Path=/";
  localStorage.setItem("preferred-language", "fr");
  await i18n.changeLanguage("fr");
});

describe("NavbarAuthSection", () => {
  beforeEach(() => {
    logout.mockReset();
    logout.mockResolvedValue(undefined);
    useAuthStore.getState().clearAuth();
  });

  it("shows a Log in link when signed out", () => {
    render(<NavbarAuthSection />);

    expect(screen.getByRole("link", { name: "Connexion" })).toHaveAttribute(
      "href",
      "/login",
    );
  });

  it("shows the account identity and logout in the account menu", async () => {
    useAuthStore.getState().setAuth(
      {
        id: "u1",
        fullName: "Ama Boateng",
        email: "ama@example.com",
        role: "USER",
      },
      "token",
    );

    render(<NavbarAuthSection />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /Ama Boateng/ }));

    expect(await screen.findByText("Ama Boateng")).toBeInTheDocument();
    expect(
      screen.getByRole("menuitem", { name: "Se déconnecter" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Connexion" }),
    ).not.toBeInTheDocument();
  });

  it("does not show a Dashboard link for a plain USER/client", async () => {
    useAuthStore.getState().setAuth(
      {
        id: "u1",
        fullName: "Ama Boateng",
        email: "ama@example.com",
        role: "USER",
      },
      "token",
    );

    render(<NavbarAuthSection />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /Ama Boateng/ }));

    await screen.findByRole("menu");
    expect(
      screen.queryByRole("menuitem", { name: /tableau de bord/i }),
    ).not.toBeInTheDocument();
  });

  it("shows a Dashboard link for a DEVELOPER, without requiring logout", async () => {
    useAuthStore.getState().setAuth(
      {
        id: "u1",
        fullName: "Kofi Mensah",
        email: "kofi@example.com",
        role: "DEVELOPER",
      },
      "token",
    );

    render(<NavbarAuthSection />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /Kofi Mensah/ }));

    expect(
      await screen.findByRole("menuitem", { name: /tableau de bord/i }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      screen.getByRole("menuitem", { name: "Se déconnecter" }),
    ).toBeInTheDocument();
  });

  it("clears the session when Log out is clicked", async () => {
    useAuthStore.getState().setAuth(
      {
        id: "u1",
        fullName: "Ama Boateng",
        email: "ama@example.com",
        role: "USER",
      },
      "token",
    );
    const user = userEvent.setup();
    render(<NavbarAuthSection />);

    await user.click(screen.getByRole("button", { name: /Ama Boateng/ }));
    await screen.findByRole("menu");
    await user.click(screen.getByRole("menuitem", { name: "Se déconnecter" }));

    expect(logout).toHaveBeenCalled();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
