"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";

import { ROUTES } from "@/constants/routes";
import { House, Building2, Heart, Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The public nav's link list, split out of `Navbar` purely because active state
 * needs `usePathname`. Deliberately the smallest possible client boundary — the
 * header shell, wordmark and `NavbarAuthSection` composition all stay where they
 * were, and no state of its own is introduced.
 *
 * Active state carries `aria-current="page"` for assistive tech and is *also*
 * signalled visually by weight and colour, not colour alone (WCAG 1.4.1).
 */
export function NavbarLinks() {
  const pathname = usePathname();
  const { t } = useTranslation("common");

  const NAV_LINKS = [
    {
      href: ROUTES.PROPERTIES,
      icon: House,
      color: "text-teal-700 bg-teal-100",
      labelKey: "nav.properties",
    },
    {
      href: ROUTES.DEVELOPERS,
      icon: Building2,
      color: "text-amber-700 bg-amber-100",
      labelKey: "nav.developers",
    },
    {
      href: ROUTES.SAVED,
      icon: Heart,
      color: "text-rose-700 bg-rose-100",
      labelKey: "nav.saved",
    },
    {
      href: ROUTES.SEARCH,
      icon: Search,
      color: "text-sky-700 bg-sky-100",
      labelKey: "nav.search",
    },
  ];

  return (
    <ul className="flex items-center gap-1 text-xs xl:gap-2 xl:text-sm">
      {NAV_LINKS.map((link) => {
        // Nested routes count as their section: /properties/some-slug should
        // still light up "Properties". Home is excluded from the list entirely,
        // so there's no "/" prefix-matches-everything case to guard against.
        const isActive =
          pathname === link.href || pathname.startsWith(`${link.href}/`);

        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "focus-visible:ring-ring/50 relative inline-flex min-h-16 items-center gap-2 rounded-xl px-2 py-3 transition-colors outline-none focus-visible:ring-3 xl:gap-2.5 xl:px-3",
                isActive
                  ? "text-foreground after:bg-foreground font-medium after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex size-8 items-center justify-center rounded-xl xl:size-10",
                  link.color,
                )}
              >
                <link.icon
                  className="size-5 xl:size-6"
                  strokeWidth={1.7}
                  aria-hidden
                />
              </span>
              {t(link.labelKey)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
