"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History, ArrowRight } from "lucide-react";
import { adminService } from "@/services/admin.service";
import { useUi } from "@/components/common/UiText";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/formatters";
import { AdminFeedback, AdminPager } from "./AdminShared";

const actions: Record<string, string> = {
  DEVELOPER_REVIEW: "Provider reviewed",
  LISTING_MODERATED: "Listing moderated",
  REPORT_REVIEW: "Report reviewed",
  PILOT_ACCOUNTS_RESET: "Pilot accounts reset",
  DEMO_PORTFOLIO_PREPARED: "Demo portfolio prepared",
  ADMIN_CREATED: "Administrator created",
};
export function AdminActivity({
  preview = false,
  onViewAll,
}: {
  preview?: boolean;
  onViewAll?: () => void;
}) {
  const ui = useUi(),
    [page, setPage] = useState(1);
  const params = { page, pageSize: preview ? 5 : 20 };
  const query = useQuery({
    queryKey: ["admin", "audit", params],
    queryFn: () => adminService.audit(params),
  });
  return (
    <section
      aria-labelledby={preview ? "admin-recent-title" : "admin-audit-title"}
      className="flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id={preview ? "admin-recent-title" : "admin-audit-title"}
            className="text-subsection-title"
          >
            {ui(preview ? "Recent decisions" : "Audit history")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {ui(
              "An immutable record of administrative decisions and their reasons.",
            )}
          </p>
        </div>
        {preview && (
          <Button variant="ghost" onClick={onViewAll}>
            {ui("View all activity")}
            <ArrowRight className="size-4" />
          </Button>
        )}
      </div>
      <div className="border-border bg-card overflow-hidden rounded-xl border">
        <AdminFeedback
          loading={query.isPending}
          error={query.error}
          empty={query.data?.items.length === 0}
          retry={() => void query.refetch()}
        >
          <ol className="divide-border divide-y">
            {query.data?.items.map((event) => (
              <li key={event.id} className="flex items-start gap-3 p-5">
                <div className="bg-muted text-muted-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                  <History className="size-4" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      {ui(actions[event.action] ?? "Administrative action")}
                    </p>
                    <time
                      dateTime={event.createdAt}
                      className="text-muted-foreground text-xs"
                    >
                      {formatDateTime(event.createdAt, ui.language)}
                    </time>
                  </div>
                  <p className="text-muted-foreground mt-1 text-sm">
                    {event.reason}
                  </p>
                  <p className="text-muted-foreground mt-2 font-mono text-[10px] break-all">
                    {event.action} · {ui("Target")}: {event.targetId}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </AdminFeedback>
        {!preview && query.data && (
          <AdminPager
            page={page}
            totalPages={query.data.totalPages}
            total={query.data.total}
            onPageChange={setPage}
          />
        )}
      </div>
    </section>
  );
}
