"use client";

import Link from "next/link";
import { CircleUserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DashboardUserMenu } from "@/components/dashboard/DashboardUserMenu";
import { ROUTES } from "@/constants/routes";
import { useAuth } from "@/hooks/useAuth";

export function NavbarAuthSection() {
  const { user, isAuthenticated } = useAuth();
  const { t } = useTranslation("common");
  if (isAuthenticated && user) return <DashboardUserMenu showDashboardLink />;
  return (
    <Link
      href={ROUTES.LOGIN}
      aria-label={t("nav.login")}
      className="border-border focus-visible:ring-ring/50 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border px-2.5 text-xs font-semibold transition-shadow outline-none hover:shadow-md focus-visible:ring-3 sm:px-4"
    >
      <CircleUserRound className="size-5" strokeWidth={1.7} aria-hidden />
      <span className="hidden sm:inline">{t("nav.login")}</span>
    </Link>
  );
}
