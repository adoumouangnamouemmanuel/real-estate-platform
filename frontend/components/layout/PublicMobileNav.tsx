"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Heart, Building2, CircleUserRound } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useUi } from "@/components/common/UiText";
import { DashboardUserMenu } from "@/components/dashboard/DashboardUserMenu";
import { cn } from "@/lib/utils";

export function PublicMobileNav() {
  const pathname = usePathname(),
    ui = useUi();
  const user = useAuthStore((state) => state.user);
  if (/^\/properties\/[^/]+$/.test(pathname)) return null;
  const items = [
    {
      href: "/properties",
      label: "Explore",
      icon: Compass,
      active:
        pathname === "/" ||
        pathname === "/properties" ||
        pathname === "/search",
    },
    {
      href: "/saved",
      label: "Favorites",
      icon: Heart,
      active: pathname === "/saved",
    },
    {
      href: "/developers",
      label: "Providers",
      icon: Building2,
      active: pathname.startsWith("/developers"),
    },
    { href: "/login", label: "Account", icon: CircleUserRound, active: false },
  ];
  return (
    <nav
      aria-label={ui("Mobile marketplace navigation")}
      className="border-border bg-background fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t px-3 pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map(({ href, label, icon: Icon, active }) =>
        label === "Account" && user ? (
          <div
            key={label}
            className="flex min-h-17 flex-col items-center justify-center gap-1 text-[0.625rem] font-semibold"
          >
            <DashboardUserMenu showDashboardLink />
            <span>{ui(label)}</span>
          </div>
        ) : (
          <Link
            key={label}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring/50 flex min-h-17 flex-col items-center justify-center gap-1 rounded-lg text-[0.625rem] font-semibold outline-none focus-visible:ring-3",
              active
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon
              className="size-5.5"
              strokeWidth={active ? 2.2 : 1.7}
              aria-hidden
            />
            {ui(label)}
          </Link>
        ),
      )}
    </nav>
  );
}
