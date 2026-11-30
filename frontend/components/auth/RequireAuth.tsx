"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Loading } from "@/components/common/Loading";
import { ROUTES } from "@/constants/routes";
import { useAuthStore } from "@/store/authStore";
import type { UserRole } from "@/types";

interface RequireAuthProps {
  children: React.ReactNode;
  /** Required role. Administrative access does not grant developer ownership. */
  role?: UserRole;
}

function hasRequiredRole(
  userRole: UserRole | undefined,
  requiredRole: UserRole,
) {
  return (
    userRole !== undefined &&
    (requiredRole === "USER" || userRole === requiredRole)
  );
}

/** Restores the API-host session before showing the role-specific shell. Backend checks remain authoritative. */
export function RequireAuth({ children, role }: RequireAuthProps) {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);

  const isForbidden =
    isAuthenticated && !!role && !hasRequiredRole(user?.role, role);

  useEffect(() => {
    if (isBootstrapping) return;

    if (!isAuthenticated) {
      router.replace(
        `${ROUTES.LOGIN}?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
    } else if (isForbidden) {
      router.replace(ROUTES.FORBIDDEN);
    }
  }, [isBootstrapping, isAuthenticated, isForbidden, router]);

  if (isBootstrapping || !isAuthenticated || isForbidden) {
    return <Loading />;
  }

  return children;
}
