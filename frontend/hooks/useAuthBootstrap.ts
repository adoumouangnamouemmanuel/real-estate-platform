"use client";

import { useEffect } from "react";

import { authService } from "@/services";
import { useAuthStore } from "@/store/authStore";
import { isSessionExpired } from "@/lib/api";

/**
 * Restores the in-memory session from the HttpOnly refresh cookie on app load — the
 * access token itself is never persisted (docs/ARCHITECTURE.md §6), so every full
 * page load waits until this resolves. Called from app/providers.tsx, with
 * explicit retry after a connection failure; state lives in the store so other
 * components (RequireAuth, Navbar) can read it without re-triggering the fetch.
 */
export function useAuthBootstrap() {
  const setBootstrapped = useAuthStore((state) => state.setBootstrapped);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);

  useEffect(() => {
    if (!isBootstrapping) return;
    let cancelled = false;
    let failed = false;

    authService
      .refresh()
      .catch((error: unknown) => {
        failed =
          !isSessionExpired(error) && !useAuthStore.getState().isAuthenticated;
      })
      .finally(() => {
        if (!cancelled) setBootstrapped(failed);
      });

    return () => {
      cancelled = true;
    };
  }, [isBootstrapping, setBootstrapped]);
}
