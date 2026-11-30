"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flag, Eye, CheckCircle2, XCircle, Clock3 } from "lucide-react";
import {
  adminService,
  type AdminAction,
  type AdminInspection,
} from "@/services/admin.service";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
import { formatDateTime } from "@/lib/formatters";
import { AdminFeedback, AdminPager, AdminStatus } from "./AdminShared";

export function AdminReports({
  onAction,
  onInspect,
}: {
  onAction: (action: AdminAction) => void;
  onInspect: (target: AdminInspection) => void;
}) {
  const ui = useUi(),
    [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "reports", { page, pageSize: 12 }],
    queryFn: () => adminService.reports({ page, pageSize: 12 }),
  });
  return (
    <section
      aria-labelledby="admin-report-title"
      className="flex flex-col gap-4"
    >
      <div>
        <h2 id="admin-report-title" className="text-subsection-title">
          {ui("Trust and safety")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {ui(
            "Review reported content and leave a clear, traceable resolution.",
          )}
        </p>
      </div>
      <div className="border-border bg-card overflow-hidden rounded-xl border">
        <AdminFeedback
          loading={query.isPending}
          error={query.error}
          empty={query.data?.items.length === 0}
          retry={() => void query.refetch()}
        >
          <div className="divide-border divide-y">
            {query.data?.items.map((report) => (
              <article key={report.id} className="flex flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Flag className="text-primary size-4" />
                    <h3 className="font-medium">{report.reason}</h3>
                    <AdminStatus status={report.status} />
                  </div>
                  <time
                    className="text-muted-foreground text-xs"
                    dateTime={report.createdAt}
                  >
                    {formatDateTime(report.createdAt, ui.language)}
                  </time>
                </div>
                {report.description && (
                  <p className="text-muted-foreground text-sm">
                    {report.description}
                  </p>
                )}
                <p className="text-muted-foreground text-xs break-all">
                  {ui(
                    report.targetType === "PROPERTY" ? "Listing" : "Provider",
                  )}{" "}
                  · {report.targetId}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onInspect({
                        kind:
                          report.targetType === "PROPERTY"
                            ? "listing"
                            : "provider",
                        id: report.targetId,
                      })
                    }
                  >
                    <Eye className="size-3.5" />
                    {ui("Inspect target")}
                  </Button>
                  {report.status !== "UNDER_REVIEW" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onAction({
                          kind: "report",
                          id: report.id,
                          name: ui(report.reason),
                          status: "UNDER_REVIEW",
                        })
                      }
                    >
                      <Clock3 className="size-3.5" />
                      {ui("Review")}
                    </Button>
                  )}
                  {report.status !== "RESOLVED" && (
                    <Button
                      size="sm"
                      onClick={() =>
                        onAction({
                          kind: "report",
                          id: report.id,
                          name: ui(report.reason),
                          status: "RESOLVED",
                        })
                      }
                    >
                      <CheckCircle2 className="size-3.5" />
                      {ui("Resolve")}
                    </Button>
                  )}
                  {report.status !== "DISMISSED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onAction({
                          kind: "report",
                          id: report.id,
                          name: ui(report.reason),
                          status: "DISMISSED",
                        })
                      }
                    >
                      <XCircle className="size-3.5" />
                      {ui("Dismiss")}
                    </Button>
                  )}
                  {report.targetType === "PROPERTY" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        onAction({
                          kind: "listing",
                          id: report.targetId,
                          name: ui("Reported listing"),
                          status: "SUSPENDED",
                        })
                      }
                    >
                      {ui("Withdraw listing")}
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </AdminFeedback>
        {query.data && (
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
