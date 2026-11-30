"use client";
import Link from "next/link";
import { useState } from "react";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Building2,
  Flag,
  History,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useUi } from "@/components/common/UiText";
import { SkipToContentLink } from "@/components/common/SkipToContentLink";
import { LanguageToggle } from "@/components/common/LanguageToggle";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { DashboardUserMenu } from "@/components/dashboard/DashboardUserMenu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AdminAction, AdminInspection } from "@/services/admin.service";
import { AdminOverview, type AdminSection } from "./AdminOverview";
import { AdminProviders } from "./AdminProviders";
import { AdminListings } from "./AdminListings";
import { AdminReports } from "./AdminReports";
import { AdminActivity } from "./AdminActivity";
import { AdminActionDialog } from "./AdminActionDialog";
import { AdminInspector } from "./AdminInspector";

const sections = [
  { value: "overview", label: "Overview", icon: LayoutDashboard },
  { value: "providers", label: "Providers", icon: Users },
  { value: "listings", label: "Listings", icon: Building2 },
  { value: "reports", label: "Reports", icon: Flag },
  { value: "activity", label: "Activity", icon: History },
] as const;
export function AdminConsole() {
  const ui = useUi(),
    cache = useQueryClient();
  const fetching = useIsFetching({ queryKey: ["admin"] });
  const [section, setSection] = useState<AdminSection>("overview");
  const [action, setAction] = useState<AdminAction | null>(null),
    [inspection, setInspection] = useState<AdminInspection | null>(null);
  const review = (next: AdminAction) => {
    setInspection(null);
    setAction(next);
  };
  return (
    <div className="bg-muted/20 min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <SkipToContentLink targetId="admin-content" />
      <aside className="border-border bg-card border-b lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
        <Link
          href="/"
          className="focus-visible:ring-ring flex items-center gap-3 px-5 py-5 outline-none focus-visible:ring-2"
        >
          <span className="bg-primary text-primary-foreground flex size-10 items-center justify-center rounded-xl">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <span>
            <span className="block text-lg font-semibold tracking-tight">
              Lumavok
            </span>
            <span className="text-muted-foreground block text-[11px] tracking-widest uppercase">
              {ui("Administration")}
            </span>
          </span>
        </Link>
        <nav
          aria-label={ui("Administration navigation")}
          className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-4 lg:pt-5"
        >
          {sections.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={section === value}
              onClick={() => setSection(value)}
              className={cn(
                "focus-visible:ring-ring flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors outline-none focus-visible:ring-2",
                section === value
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden />
              {ui(label)}
            </button>
          ))}
        </nav>
        <div className="text-muted-foreground mt-auto hidden flex-col gap-3 px-5 pb-5 text-xs lg:flex">
          <p className="border-border border-t pt-5 leading-relaxed">
            {ui("Private workspace for marketplace quality and trust.")}
          </p>
          <Link
            href="/"
            className="hover:text-foreground flex items-center gap-2"
          >
            {ui("Back to marketplace")}
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="border-border bg-background/95 sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div>
            <p className="text-muted-foreground text-[11px] tracking-wider uppercase">
              Lumavok Real State
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">
              {ui("Administration")}
            </h1>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              aria-label={ui("Refresh administration")}
              disabled={fetching > 0}
              onClick={() =>
                void cache.invalidateQueries({ queryKey: ["admin"] })
              }
            >
              <RefreshCw
                className={cn("size-4", fetching > 0 && "animate-spin")}
              />
            </Button>
            <LanguageToggle />
            <ThemeToggle />
            <DashboardUserMenu />
          </div>
        </header>
        <main
          id="admin-content"
          className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {section === "overview" && <AdminOverview onNavigate={setSection} />}
          {section === "providers" && (
            <AdminProviders onAction={review} onInspect={setInspection} />
          )}
          {section === "listings" && (
            <AdminListings onAction={review} onInspect={setInspection} />
          )}
          {section === "reports" && (
            <AdminReports onAction={review} onInspect={setInspection} />
          )}
          {section === "activity" && <AdminActivity />}
        </main>
      </div>
      {action && (
        <AdminActionDialog
          key={`${action.kind}-${action.id}-${JSON.stringify(action)}`}
          action={action}
          onClose={() => setAction(null)}
        />
      )}
      {inspection && (
        <AdminInspector
          key={`${inspection.kind}-${inspection.id}`}
          target={inspection}
          onClose={() => setInspection(null)}
          onAction={review}
        />
      )}
    </div>
  );
}
