"use client";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Clock3,
  BadgeCheck,
  Building2,
  Eye,
  Flag,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { adminService } from "@/services/admin.service";
import { useUi } from "@/components/common/UiText";
import { Button } from "@/components/ui/button";
import { AdminFeedback } from "./AdminShared";
import { AdminActivity } from "./AdminActivity";

export type AdminSection =
  "overview" | "providers" | "listings" | "reports" | "activity";
const metrics = [
  {
    key: "providers",
    title: "Property providers",
    icon: Users,
    section: "providers",
  },
  {
    key: "pendingProviders",
    title: "Awaiting review",
    icon: Clock3,
    section: "providers",
  },
  {
    key: "verifiedProviders",
    title: "Verified providers",
    icon: BadgeCheck,
    section: "providers",
  },
  {
    key: "listings",
    title: "Total listings",
    icon: Building2,
    section: "listings",
  },
  {
    key: "publicListings",
    title: "Public listings",
    icon: Eye,
    section: "listings",
  },
  { key: "openReports", title: "Open reports", icon: Flag, section: "reports" },
] as const;
export function AdminOverview({
  onNavigate,
}: {
  onNavigate: (section: AdminSection) => void;
}) {
  const ui = useUi();
  const query = useQuery({
    queryKey: ["admin", "summary"],
    queryFn: adminService.summary,
  });
  return (
    <div className="flex flex-col gap-8">
      <section className="bg-primary text-primary-foreground flex flex-col justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:items-center sm:p-8">
        <div className="flex flex-col gap-3">
          <span className="flex items-center gap-2 text-xs font-medium tracking-widest uppercase opacity-80">
            <ShieldCheck className="size-4" />
            {ui("Trust starts with good decisions")}
          </span>
          <h2 className="font-display max-w-xl text-3xl leading-tight font-semibold sm:text-4xl">
            {ui("A clear view of your marketplace.")}
          </h2>
          <p className="max-w-lg text-sm leading-relaxed opacity-80">
            {ui(
              "Review providers, protect listing quality and keep every decision accountable.",
            )}
          </p>
        </div>
        <Button
          variant="secondary"
          className="w-fit shrink-0"
          onClick={() => onNavigate("providers")}
        >
          {ui("Review applications")}
          <ArrowRight className="size-4" />
        </Button>
      </section>
      <AdminFeedback
        loading={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {metrics.map(({ key, title, icon: Icon, section }) => (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(section)}
              className="border-border bg-card hover:border-primary/40 focus-visible:ring-ring flex min-h-32 flex-col gap-4 rounded-xl border p-5 text-left transition-colors outline-none focus-visible:ring-2"
            >
              <div className="text-muted-foreground flex w-full items-center justify-between gap-2">
                <span className="text-xs font-medium sm:text-sm">
                  {ui(title)}
                </span>
                <Icon className="text-primary size-4" aria-hidden />
              </div>
              <span className="text-3xl font-semibold tracking-tight">
                {query.data?.[key].toLocaleString(ui.locale) ?? "—"}
              </span>
            </button>
          ))}
        </div>
      </AdminFeedback>
      <div className="border-border bg-muted/30 rounded-xl border p-4 text-sm">
        <p className="font-medium">{ui("Publication is a separate review")}</p>
        <p className="text-muted-foreground mt-1 leading-relaxed">
          {ui(
            "A listing can be active in a portfolio without being public. Provider approval and complete pricing determine public visibility.",
          )}
        </p>
      </div>
      <AdminActivity preview onViewAll={() => onNavigate("activity")} />
    </div>
  );
}
