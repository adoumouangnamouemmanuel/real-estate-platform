import axios, { AxiosError, AxiosHeaders } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, refreshSession } from "./api";
import { useAuthStore } from "@/store/authStore";
const original = api.defaults.adapter;
afterEach(() => {
  api.defaults.adapter = original;
  vi.restoreAllMocks();
  useAuthStore.getState().clearAuth();
});
describe("API session refresh", () => {
  it("retries a delayed old-token rejection with the newer token without rotating again", async () => {
    const user = {
      id: "u1",
      fullName: "Client",
      email: "c@example.test",
      role: "USER" as const,
    };
    useAuthStore.getState().setAuth(user, "old");
    const refresh = vi.spyOn(axios, "post");
    api.defaults.adapter = async (config) => {
      if (config.headers.Authorization === "Bearer old") {
        useAuthStore.getState().setAuth(user, "new");
        throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          data: {},
          headers: new AxiosHeaders(),
          config,
        });
      }
      return {
        status: 200,
        statusText: "OK",
        data: {},
        headers: new AxiosHeaders(),
        config,
      };
    };
    await expect(api.get("/favorites")).resolves.toMatchObject({ status: 200 });
    expect(refresh).not.toHaveBeenCalled();
  });

  it("does not clear a newer login when an older refresh is rejected", async () => {
    useAuthStore
      .getState()
      .setAuth(
        { id: "u1", fullName: "Client", email: "c@example.test", role: "USER" },
        "old",
      );
    let reject!: (error: unknown) => void;
    const refresh = vi.spyOn(axios, "post").mockImplementation(
      () =>
        new Promise((_done, fail) => {
          reject = fail;
        }),
    );
    api.defaults.adapter = async (config) => {
      throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, {
        status: 401,
        statusText: "Unauthorized",
        data: {},
        headers: new AxiosHeaders(),
        config,
      });
    };
    const pending = api.get("/favorites");
    const assertion = expect(pending).rejects.toThrow("Refresh expired");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    useAuthStore.getState().setAuth(
      {
        id: "u2",
        fullName: "New user",
        email: "new@example.test",
        role: "USER",
      },
      "new-login",
    );
    reject(
      new AxiosError(
        "Refresh expired",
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
    await assertion;
    expect(useAuthStore.getState().accessToken).toBe("new-login");
  });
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
    vi.spyOn(axios, "post").mockRejectedValue(
      new AxiosError(
        "Refresh expired",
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

  it.each([undefined, 429, 503])(
    "preserves identity on temporary refresh failure (%s)",
    async (status) => {
      useAuthStore.getState().setAuth(
        {
          id: "u1",
          fullName: "Client",
          email: "c@example.test",
          role: "USER",
        },
        "expired",
      );
      vi.spyOn(axios, "post").mockRejectedValue(
        new AxiosError(
          "Temporarily unavailable",
          "ERR_NETWORK",
          undefined,
          undefined,
          status
            ? {
                status,
                statusText: "Unavailable",
                data: {},
                headers: new AxiosHeaders(),
                config: { headers: new AxiosHeaders() },
              }
            : undefined,
        ),
      );
      api.defaults.adapter = async (config) => {
        throw new AxiosError("Expired", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          data: {},
          headers: new AxiosHeaders(),
          config,
        });
      };
      await expect(api.get("/favorites")).rejects.toThrow(
        "Temporarily unavailable",
      );
      expect(useAuthStore.getState().isAuthenticated).toBe(true);
    },
  );

  it("does not restore a session after an explicit logout during refresh", async () => {
    let resolve!: (value: unknown) => void;
    vi.spyOn(axios, "post").mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const pending = refreshSession();
    useAuthStore.getState().clearAuth();
    resolve({
      data: {
        data: {
          accessToken: "stale",
          user: {
            id: "u1",
            fullName: "Client",
            email: "c@example.test",
            role: "USER",
          },
        },
      },
    });
    await expect(pending).rejects.toThrow("Session changed while refreshing");
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it("uses a browser-wide lock when rotating the shared cookie", async () => {
    const request = vi.fn(async (_name: string, work: () => Promise<unknown>) =>
      work(),
    );
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: { request },
    });
    vi.spyOn(axios, "post").mockResolvedValue({
      data: {
        data: {
          accessToken: "fresh",
          user: {
            id: "u1",
            fullName: "Client",
            email: "c@example.test",
            role: "USER",
          },
        },
      },
    });
    try {
      await refreshSession();
      expect(request).toHaveBeenCalledWith(
        "lumavok-session-refresh",
        expect.any(Function),
      );
    } finally {
      Object.defineProperty(navigator, "locks", {
        configurable: true,
        value: undefined,
      });
    }
  });
});
