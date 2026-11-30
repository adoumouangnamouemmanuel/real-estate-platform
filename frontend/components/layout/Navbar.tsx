"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { House } from "lucide-react";
import { AccessibilityPanel } from "@/components/common/AccessibilityPanel";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { NavbarAuthSection } from "@/components/layout/NavbarAuthSection";
import { NavbarLinks } from "@/components/layout/NavbarLinks";
import { SearchLauncher } from "@/components/search/SearchLauncher";
import { UiText } from "@/components/common/UiText";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";
import { parsePropertyFilters } from "@/lib/propertyFilters";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname(),
    params = useSearchParams();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () =>
      setScrolled((previous) => window.scrollY > (previous ? 20 : 140));
    window.addEventListener("scroll", onScroll, { passive: true });
    const frame = requestAnimationFrame(onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  const home = pathname === "/",
    expanded = home && !scrolled,
    detail = /^\/properties\/[^/]+$/.test(pathname);
  const filters = parsePropertyFilters(Object.fromEntries(params.entries()));
  return (
    <header
      data-marketplace-header
      className={cn(
        "border-border bg-background sticky top-0 z-40 border-b",
        detail && "hidden md:block",
      )}
    >
      <div className="container-page flex h-[76px] items-center justify-between gap-5 lg:h-auto lg:min-h-[88px]">
        <Link
          href={ROUTES.HOME}
          className="text-primary focus-visible:ring-ring/50 hidden shrink-0 items-center gap-2 rounded-xl text-[1.5625rem] font-bold tracking-[-0.06em] outline-none focus-visible:ring-3 lg:inline-flex"
        >
          <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-[13px]">
            <House className="size-5" strokeWidth={1.8} aria-hidden />
          </span>
          {APP_NAME}
        </Link>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-4 lg:max-w-[570px]">
          {expanded && (
            <div className="hidden max-w-full min-w-0 [scrollbar-width:none] overflow-x-auto lg:block">
              <NavbarLinks />
            </div>
          )}
          {!expanded && (
            <SearchLauncher
              key={pathname + params.toString()}
              initialFilters={filters}
            />
          )}
          {expanded && (
            <div className="w-full lg:hidden">
              <SearchLauncher initialFilters={filters} />
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={ROUTES.REGISTER + "?account=provider"}
            className="hover:bg-muted hidden min-h-11 items-center rounded-full px-4 text-sm font-semibold 2xl:flex"
          >
            <UiText text="List your property" />
          </Link>
          <LanguageToggle />
          <div className="hidden lg:block">
            <AccessibilityPanel className="bg-muted/70 size-11 rounded-full" />
          </div>
          <div className="hidden lg:block">
            <NavbarAuthSection />
          </div>
        </div>
      </div>
      {expanded && (
        <div className="container-page hidden lg:block">
          <SearchLauncher expanded initialFilters={filters} />
        </div>
      )}
    </header>
  );
}
