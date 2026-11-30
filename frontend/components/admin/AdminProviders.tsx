"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BadgeCheck,
  Eye,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  Clock3,
} from "lucide-react";
import {
  adminService,
  type AdminAction,
  type AdminInspection,
} from "@/services/admin.service";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
import {
  AdminFeedback,
  AdminPager,
  AdminSearch,
  AdminStatus,
} from "./AdminShared";

export function AdminProviders({
  onAction,
  onInspect,
}: {
  onAction: (action: AdminAction) => void;
  onInspect: (target: AdminInspection) => void;
}) {
  const ui = useUi();
  const [page, setPage] = useState(1),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("");
  const params = {
    page,
    pageSize: 12,
    q: q || undefined,
    status: status || undefined,
  };
  const query = useQuery({
    queryKey: ["admin", "providers", params],
    queryFn: () => adminService.providers(params),
  });
  return (
    <section
      aria-labelledby="admin-provider-title"
      className="flex flex-col gap-4"
    >
      <div>
        <h2 id="admin-provider-title" className="text-subsection-title">
          {ui("Provider review")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {ui(
            "Review applications, manage access and record evidence-based verification.",
          )}
        </p>
      </div>
      <div className="border-border bg-card overflow-hidden rounded-xl border">
        <AdminSearch
          value={q}
          onChange={(value) => {
            setQ(value);
            setPage(1);
          }}
          status={status}
          onStatusChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={["PENDING", "APPROVED", "SUSPENDED"]}
        />
        <AdminFeedback
          loading={query.isPending}
          error={query.error}
          empty={query.data?.items.length === 0}
          retry={() => void query.refetch()}
        >
          <div className="divide-border divide-y">
            {query.data?.items.map((provider) => {
              const name =
                provider.businessName ||
                provider.user.fullName ||
                provider.user.email;
              return (
                <article
                  key={provider.id}
                  className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-semibold"
                      aria-hidden
                    >
                      {name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium">{name}</h3>
                        <AdminStatus status={provider.approvalStatus} />
                        {provider.isVerified && (
                          <BadgeCheck
                            className="text-primary size-4"
                            aria-label={ui("Verified")}
                          />
                        )}
                      </div>
                      <p className="text-muted-foreground mt-1 text-xs break-all">
                        {provider.user.email}
                      </p>
                      <p className="text-muted-foreground mt-1 text-xs">
                        {provider.city || ui("City not provided")} ·{" "}
                        {ui(
                          provider._count.properties === 1
                            ? "{{count}} linked listing"
                            : "{{count}} linked listings",
                          {
                            count: provider._count.properties,
                          },
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        onInspect({ kind: "provider", id: provider.id })
                      }
                    >
                      <Eye className="size-3.5" />
                      {ui("Inspect")}
                    </Button>
                    {provider.approvalStatus !== "APPROVED" && (
                      <Button
                        size="sm"
                        onClick={() =>
                          onAction({
                            kind: "provider",
                            id: provider.id,
                            name,
                            approvalStatus: "APPROVED",
                          })
                        }
                      >
                        <UserCheck className="size-3.5" />
                        {ui("Approve")}
                      </Button>
                    )}
                    {provider.approvalStatus !== "PENDING" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          onAction({
                            kind: "provider",
                            id: provider.id,
                            name,
                            approvalStatus: "PENDING",
                          })
                        }
                      >
                        <Clock3 className="size-3.5" />
                        {ui("Return to review")}
                      </Button>
                    )}
                    {provider.approvalStatus !== "SUSPENDED" && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() =>
                          onAction({
                            kind: "provider",
                            id: provider.id,
                            name,
                            approvalStatus: "SUSPENDED",
                          })
                        }
                      >
                        <ShieldOff className="size-3.5" />
                        {ui("Suspend")}
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        onAction({
                          kind: "verification",
                          id: provider.id,
                          name,
                          isVerified: !provider.isVerified,
                        })
                      }
                    >
                      <ShieldCheck className="size-3.5" />
                      {ui(
                        provider.isVerified
                          ? "Remove verification"
                          : "Record verification",
                      )}
                    </Button>
                  </div>
                </article>
              );
            })}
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
