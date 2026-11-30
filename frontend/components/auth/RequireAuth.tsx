"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { Loading } from "@/components/common/Loading";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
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
  const ui = useUi();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isBootstrapping = useAuthStore((state) => state.isBootstrapping);
  const bootstrapError = useAuthStore((state) => state.bootstrapError);
  const retryBootstrap = useAuthStore((state) => state.retryBootstrap);

  const isForbidden =
    isAuthenticated && !!role && !hasRequiredRole(user?.role, role);

  useEffect(() => {
    if (isBootstrapping || bootstrapError) return;

    if (!isAuthenticated) {
      router.replace(
        `${ROUTES.LOGIN}?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
    } else if (isForbidden) {
      router.replace(ROUTES.FORBIDDEN);
    }
  }, [isBootstrapping, bootstrapError, isAuthenticated, isForbidden, router]);

  if (bootstrapError && !isAuthenticated)
    return (
      <ErrorState
        title={ui("Couldn't restore your session.")}
        description={ui(
          "Check your connection and try again. Your session has not been signed out.",
        )}
        action={<Button onClick={retryBootstrap}>{ui("Retry")}</Button>}
      />
    );

  if (isBootstrapping || !isAuthenticated || isForbidden) {
    return <Loading />;
  }

  return children;
}
