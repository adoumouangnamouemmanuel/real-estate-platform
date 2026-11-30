"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
const provider = z.object({
  id: z.string(),
  businessName: z.string().nullable(),
  city: z.string(),
  approvalStatus: z.string(),
  isVerified: z.boolean(),
});
const report = z.object({
  id: z.string(),
  targetId: z.string(),
  targetType: z.enum(["PROPERTY", "PROPERTY_DEVELOPER"]),
  reason: z.string(),
  description: z.string().nullable(),
  status: z.string(),
});
const audit = z.object({
  id: z.string(),
  action: z.string(),
  targetId: z.string(),
  reason: z.string(),
  createdAt: z.string(),
});
const ownedListing = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  price: z.number(),
  currency: z.string().nullable().optional(),
});
const page = <T extends z.ZodType>(item: T) =>
  z.object({
    success: z.literal(true),
    data: z.object({
      items: z.array(item),
      page: z.number(),
      totalPages: z.number(),
    }),
  });
export function AdminConsole() {
  const [reason, setReason] = useState(""),
    [index, setIndex] = useState(1),
    cache = useQueryClient();
  const providers = useQuery({
    queryKey: ["admin", "providers", index],
    queryFn: async () =>
      page(provider).parse(
        (
          await api.get("/admin/developers", {
            params: { page: index, pageSize: 20 },
          })
        ).data,
      ).data,
  });
  const portfolio = useQuery({
    queryKey: ["admin", "portfolio", index],
    queryFn: async () =>
      page(ownedListing).parse(
        (
          await api.get("/admin/portfolio", {
            params: { page: index, pageSize: 20 },
          })
        ).data,
      ).data,
  });
  const reports = useQuery({
    queryKey: ["admin", "reports", index],
    queryFn: async () =>
      page(report).parse(
        (
          await api.get("/admin/reports", {
            params: { page: index, pageSize: 20 },
          })
        ).data,
      ).data,
  });
  const history = useQuery({
    queryKey: ["admin", "audit", index],
    queryFn: async () =>
      page(audit).parse(
        (
          await api.get("/admin/audit", {
            params: { page: index, pageSize: 20 },
          })
        ).data,
      ).data,
  });
  const change = useMutation({
    mutationFn: ({
      path,
      body,
    }: {
      path: string;
      body: Record<string, string | boolean>;
    }) => api.patch(path, { ...body, reason }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ["admin"] }),
  });
  const disabled = change.isPending || reason.trim().length < 5;
  return (
    <main className="container-page flex flex-col gap-6 py-8">
      <Link href="/">Back to marketplace</Link>
      <h1 className="text-page-title">Lumavok administration</h1>
      <section className="flex flex-col gap-3">
        <h2 className="text-subsection-title">Your preserved listings</h2>
        <p>
          These records belong to your administrator account. Provider editing
          permissions are separate. Listings with incomplete pricing or provider
          details need review before public release.
        </p>
        {portfolio.isPending && <p>Loading owned listings…</p>}
        {portfolio.isError && (
          <p role="alert">
            Owned listings could not be loaded.{" "}
            <Button onClick={() => void portfolio.refetch()}>Retry</Button>
          </p>
        )}
        {portfolio.data?.items.length === 0 && (
          <p>No owned listings on this page.</p>
        )}
        {portfolio.data?.items.map((item) => (
          <article key={item.id} className="border-border rounded border p-3">
            <p className="font-semibold">{item.title || "Untitled listing"}</p>
            <p>
              {item.status} ·{" "}
              {item.currency
                ? `${item.currency} ${item.price.toLocaleString()}`
                : "Currency requires review"}
            </p>
          </article>
        ))}
      </section>
      <label>
        Review reason or private evidence reference
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={5}
          maxLength={1000}
          className="border-input block w-full rounded border p-2"
        />
      </label>
      <p className="text-muted-foreground">
        Verify identity or business evidence through your approved private
        process before assigning a badge. Record a reference here; do not paste
        identity documents.
      </p>
      {change.isError && <p role="alert">{getErrorMessage(change.error)}</p>}
      {change.isSuccess && <p role="status">Review recorded.</p>}
      <section className="flex flex-col gap-3">
        <h2 className="text-subsection-title">Providers</h2>
        {providers.isPending && <p>Loading providers…</p>}
        {providers.isError && (
          <p role="alert">
            {getErrorMessage(providers.error)}
            <Button onClick={() => void providers.refetch()}>Retry</Button>
          </p>
        )}
        {providers.data?.items.length === 0 && (
          <p>No providers on this page.</p>
        )}
        {providers.data?.items.map((p) => (
          <article
            key={p.id}
            className="border-border flex flex-wrap items-center gap-3 rounded border p-3"
          >
            <span>
              {p.businessName ?? p.id} · {p.city} · {p.approvalStatus}
            </span>
            {["APPROVED", "PENDING", "SUSPENDED"].map((status) => (
              <Button
                key={status}
                disabled={disabled || p.approvalStatus === status}
                onClick={() => {
                  if (
                    status !== "SUSPENDED" ||
                    window.confirm(
                      "Suspend this provider and invalidate their sessions?",
                    )
                  )
                    change.mutate({
                      path: `/admin/developers/${p.id}`,
                      body: { approvalStatus: status },
                    });
                }}
              >
                {status}
              </Button>
            ))}
            <Button
              disabled={disabled}
              onClick={() =>
                change.mutate({
                  path: `/admin/developers/${p.id}`,
                  body: { isVerified: !p.isVerified },
                })
              }
            >
              {p.isVerified ? "Remove verification" : "Record verification"}
            </Button>
          </article>
        ))}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-subsection-title">Reports</h2>
        {reports.isPending && <p>Loading reports…</p>}
        {reports.isError && (
          <p role="alert">
            {getErrorMessage(reports.error)}
            <Button onClick={() => void reports.refetch()}>Retry</Button>
          </p>
        )}
        {reports.data?.items.length === 0 && <p>No reports on this page.</p>}
        {reports.data?.items.map((r) => (
          <article
            key={r.id}
            className="border-border flex flex-col gap-2 rounded border p-3"
          >
            <p>
              {r.reason} · {r.status}
            </p>
            <p>{r.description}</p>
            <Link
              href={
                r.targetType === "PROPERTY"
                  ? `/properties/${r.targetId}`
                  : `/developers/${r.targetId}`
              }
            >
              Inspect reported item
            </Link>
            <div className="flex flex-wrap gap-2">
              {["UNDER_REVIEW", "RESOLVED", "DISMISSED"].map((status) => (
                <Button
                  key={status}
                  disabled={disabled}
                  onClick={() =>
                    change.mutate({
                      path: `/admin/reports/${r.id}`,
                      body: { status },
                    })
                  }
                >
                  {status}
                </Button>
              ))}
              {r.targetType === "PROPERTY" && (
                <Button
                  disabled={disabled}
                  onClick={() => {
                    if (window.confirm("Withdraw the reported listing?"))
                      change.mutate({
                        path: `/admin/listings/${r.targetId}`,
                        body: { status: "SUSPENDED" },
                      });
                  }}
                >
                  Withdraw listing
                </Button>
              )}
            </div>
          </article>
        ))}
      </section>
      <section>
        <h2 className="text-subsection-title">Audit history</h2>
        {history.isError && (
          <p role="alert">Audit history could not be loaded.</p>
        )}
        {history.data?.items.map((event) => (
          <p key={event.id}>
            {new Date(event.createdAt).toLocaleString()} · {event.action} ·{" "}
            {event.targetId} · {event.reason}
          </p>
        ))}
      </section>
      <nav aria-label="Administration pages" className="flex gap-3">
        <Button disabled={index === 1} onClick={() => setIndex(index - 1)}>
          Previous
        </Button>
        <span>Page {index}</span>
        <Button
          disabled={
            index >=
            Math.max(
              providers.data?.totalPages ?? 1,
              reports.data?.totalPages ?? 1,
              history.data?.totalPages ?? 1,
              portfolio.data?.totalPages ?? 1,
            )
          }
          onClick={() => setIndex(index + 1)}
        >
          Next
        </Button>
      </nav>
    </main>
  );
}
