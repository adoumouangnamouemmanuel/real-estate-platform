import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import { MOCK_PROPERTIES } from "@/services/mocks/properties.mock";
import { useAuthStore } from "@/store/authStore";
import { SavedPropertiesView } from "./SavedPropertiesView";
const state = vi.hoisted(() => ({ ids: [] as string[], fail: false }));
vi.mock("@/services", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services")>();
  const { MOCK_PROPERTIES } = await import("@/services/mocks/properties.mock");
  return {
    ...actual,
    favoriteService: {
      getState: vi.fn(async () => {
        if (state.fail) throw new Error("Offline");
        return { ids: [...state.ids], countDeltas: {} };
      }),
      toggleFavorite: vi.fn(async (id: string, saved: boolean) => {
        state.ids = saved
          ? [...new Set([...state.ids, id])]
          : state.ids.filter((value) => value !== id);
        return { ids: [...state.ids], countDeltas: {} };
      }),
    },
    propertyService: {
      ...actual.propertyService,
      getPropertiesByIds: vi.fn(async (ids: string[]) =>
        MOCK_PROPERTIES.filter((p) => ids.includes(p.id)),
      ),
    },
  };
});
describe("account saved properties", () => {
  beforeEach(() => {
    state.ids = [];
    state.fail = false;
    useAuthStore.setState({
      user: {
        id: "u1",
        fullName: "Client",
        email: "client@example.test",
        role: "USER",
      },
      isAuthenticated: true,
      isBootstrapping: false,
      accessToken: "synthetic",
    });
  });
  it("shows the signed-in empty state", async () => {
    renderWithQueryClient(<SavedPropertiesView />);
    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Browse properties/ }),
    ).toHaveAttribute("href", "/properties");
  });
  it("does not flash a sign-in invitation while restoring a session", () => {
    useAuthStore.setState({
      isAuthenticated: false,
      isBootstrapping: true,
      user: null,
      accessToken: null,
    });
    renderWithQueryClient(<SavedPropertiesView />);
    expect(
      screen.getByLabelText("Loading your saved properties"),
    ).toHaveAttribute("aria-busy", "true");
    expect(
      screen.queryByRole("link", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });
  it("shows account-backed saved properties and honest storage copy", async () => {
    state.ids = [MOCK_PROPERTIES[0].id];
    renderWithQueryClient(<SavedPropertiesView />);
    expect(
      await screen.findByText(MOCK_PROPERTIES[0].title),
    ).toBeInTheDocument();
    expect(screen.getByText(/linked to your account/)).toBeInTheDocument();
    expect(
      screen.queryByText(/stored in this browser only/),
    ).not.toBeInTheDocument();
  });
  it("removes a saved listing through the shared favorite mutation", async () => {
    state.ids = [MOCK_PROPERTIES[0].id];
    renderWithQueryClient(<SavedPropertiesView />);
    await screen.findByText(MOCK_PROPERTIES[0].title);
    await userEvent.setup().click(
      screen.getByRole("button", {
        name: `Remove ${MOCK_PROPERTIES[0].title} from saved properties`,
      }),
    );
    await waitFor(() => expect(state.ids).toEqual([]));
    expect(await screen.findByText("Nothing saved yet")).toBeInTheDocument();
  });
  it("does not show a removed listing", async () => {
    state.ids = ["removed", MOCK_PROPERTIES[0].id];
    renderWithQueryClient(<SavedPropertiesView />);
    expect(
      await screen.findByText(MOCK_PROPERTIES[0].title),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("shows a sign-in route to anonymous visitors", () => {
    useAuthStore.setState({ user: null, isAuthenticated: false });
    renderWithQueryClient(<SavedPropertiesView />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?redirect=%2Fsaved",
    );
  });
  it("surfaces loading failures rather than showing an empty saved list", async () => {
    state.fail = true;
    renderWithQueryClient(<SavedPropertiesView />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
