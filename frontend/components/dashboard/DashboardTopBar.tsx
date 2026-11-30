"use client";
import { UiText, useUi } from "@/components/common/UiText";
import Link from "next/link";
import { ArrowUpRight, House } from "lucide-react";

import { AccessibilityPanel } from "@/components/common/AccessibilityPanel";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { DashboardUserMenu } from "@/components/dashboard/DashboardUserMenu";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";

/** Persistent global chrome across every dashboard page — branding and the account menu. */
export function DashboardTopBar() {
  const ui = useUi();
  return (
    <header className="workspace-topbar bg-background border-border sticky top-0 z-30 border-b">
      <div className="flex min-h-20 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href={ROUTES.HOME}
          title={ui("Back to the Lumavok homepage")}
          className="flex min-h-11 items-center gap-2.5 text-lg font-semibold tracking-tight"
        >
          <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-2xl">
            <House className="size-5" aria-hidden />
          </span>
          <span>
            {APP_NAME}
            <span className="text-muted-foreground block text-[0.65rem] font-medium tracking-widest uppercase">
              <UiText text="Developer workspace" />
            </span>
          </span>
        </Link>
        <div className="flex items-center gap-1">
          <Link
            href={ROUTES.HOME}
            className="workspace-marketplace-link mr-3 hidden min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium lg:inline-flex"
          >
            <UiText text="View marketplace" />
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
          <LanguageToggle />
          <ThemeToggle />
          <AccessibilityPanel />
          <DashboardUserMenu />
        </div>
      </div>
    </header>
  );
}
