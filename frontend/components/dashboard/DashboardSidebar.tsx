"use client";
import { UiText } from "@/components/common/UiText";
import { useUi } from "@/components/common/UiText";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { ROUTES } from "@/constants/routes";
import { useUnreadNotificationCount } from "@/hooks/useNotifications";
import { cn } from "@/lib/utils";

import { getAvailableNavItems } from "./dashboard-nav";

function isItemActive(pathname: string, href: string): boolean {
  return href === ROUTES.DASHBOARD
    ? pathname === href
    : pathname.startsWith(href);
}

/**
 * Persistent desktop navigation: an icon-only rail from md, full icon+label from lg.
 * Hidden below md — the mobile bottom nav (DashboardMobileNav) takes over there.
 */
export function DashboardSidebar() {
  const ui = useUi();
  const pathname = usePathname();
  const { data: unreadCount } = useUnreadNotificationCount();
  const hasUnread = Boolean(unreadCount);

  return (
    <aside className="workspace-sidebar border-border bg-background hidden shrink-0 border-r md:flex md:w-20 lg:w-64">
      <nav
        aria-label={ui("Dashboard")}
        className="flex w-full flex-col gap-2 p-3 lg:p-5"
      >
        {getAvailableNavItems().map((item) => {
          const Icon = item.icon;
          const active = isItemActive(pathname, item.href);
          const showUnreadBadge =
            item.href === ROUTES.NOTIFICATIONS && hasUnread;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              title={ui(item.label)}
              className={cn(
                "flex min-h-12 items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium transition-colors",
                active
                  ? "bg-primary/8 text-primary ring-primary/10 ring-1"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )}
            >
              <span className="relative shrink-0">
                <Icon className="size-4.5" aria-hidden />
                {showUnreadBadge && (
                  <span
                    aria-hidden
                    className="bg-primary border-sidebar absolute -top-1 -right-1 size-2 rounded-full border lg:hidden"
                  />
                )}
              </span>
              <span className="hidden flex-1 items-center justify-between gap-2 lg:flex">
                <UiText text={item.label} />
                {showUnreadBadge && (
                  <Badge variant="default" className="tabular-nums">
                    {unreadCount}
                  </Badge>
                )}
              </span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
