import { create } from "zustand";

import type { User } from "@/types";

export interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  /** True until the one-time session-restore call (useAuthBootstrap) resolves. */
  isBootstrapping: boolean;
  bootstrapError: boolean;
  authRevision: number;
  setAuth: (user: User, accessToken: string) => void;
  clearAuth: () => void;
  setBootstrapped: (error?: boolean) => void;
  retryBootstrap: () => void;
}

/** Access token lives in memory only — never persisted, per the token strategy in docs/ARCHITECTURE.md. */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isBootstrapping: true,
  bootstrapError: false,
  authRevision: 0,
  setAuth: (user, accessToken) =>
    set((state) => ({
      user,
      accessToken,
      isAuthenticated: true,
      bootstrapError: false,
      authRevision: state.authRevision + 1,
    })),
  clearAuth: () =>
    set((state) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      bootstrapError: false,
      authRevision: state.authRevision + 1,
    })),
  setBootstrapped: (error = false) =>
    set({ isBootstrapping: false, bootstrapError: error }),
  retryBootstrap: () => set({ isBootstrapping: true, bootstrapError: false }),
}));
