import axios, { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import { useAuthStore } from "@/store/authStore";
const original = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = original;
  vi.restoreAllMocks();
  useAuthStore.getState().clearAuth();
});
describe("API session refresh", () => {
  it("coalesces simultaneous refreshes and normalizes the returned role", async () => {
    useAuthStore.getState().setAuth(
      {
        id: "u1",
        fullName: "Provider",
        email: "a@example.test",
        role: "DEVELOPER",
      },
      "expired",
    );
    const refresh = vi.spyOn(axios, "post").mockResolvedValue({
      data: {
        data: {
          accessToken: "fresh",
          user: {
            id: "u1",
            fullName: "Provider",
            email: "a@example.test",
            role: "PROPERTY_DEVELOPER",
            developerId: "d1",
          },
        },
      },
    });
    api.defaults.adapter = async (config) => {
      if (config.headers.Authorization !== "Bearer fresh")
        throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          data: {},
          headers: new AxiosHeaders(),
          config,
        });
      return {
        status: 200,
        statusText: "OK",
        data: { success: true },
        headers: new AxiosHeaders(),
        config,
      };
    };
    const results = await Promise.all([
      api.get("/properties"),
      api.get("/developers"),
    ]);
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().user?.role).toBe("DEVELOPER");
  });
  it("does not refresh invalid login credentials", async () => {
    const refresh = vi.spyOn(axios, "post");
    api.defaults.adapter = async (config) => {
      throw new AxiosError(
        "Invalid credentials",
        "ERR_BAD_REQUEST",
        config,
        undefined,
        {
          status: 401,
          statusText: "Unauthorized",
          data: {},
          headers: new AxiosHeaders(),
          config,
        },
      );
    };
    await expect(api.post("/auth/login", {})).rejects.toThrow(
      "Invalid credentials",
    );
    expect(refresh).not.toHaveBeenCalled();
  });
  it("clears the client session if refresh fails", async () => {
    useAuthStore
      .getState()
      .setAuth(
        { id: "u1", fullName: "Client", email: "c@example.test", role: "USER" },
        "expired",
      );
    vi.spyOn(axios, "post").mockRejectedValue(new Error("Refresh expired"));
    api.defaults.adapter = async (config) => {
      throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, {
        status: 401,
        statusText: "Unauthorized",
        data: {},
        headers: new AxiosHeaders(),
        config,
      });
    };
    await expect(api.get("/favorites")).rejects.toThrow("Refresh expired");
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
