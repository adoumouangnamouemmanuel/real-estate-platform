"use client";
import { useState } from "react";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { Building2, Eye, FilePenLine, EyeOff } from "lucide-react";
import {
  adminService,
  type AdminAction,
  type AdminInspection,
} from "@/services/admin.service";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
import { formatDate, formatPrice } from "@/lib/formatters";
import {
  AdminFeedback,
  AdminPager,
  AdminSearch,
  AdminStatus,
} from "./AdminShared";

export function AdminListings({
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
    queryKey: ["admin", "listings", params],
    queryFn: () => adminService.listings(params),
  });
  return (
    <section
      aria-labelledby="admin-listing-title"
      className="flex flex-col gap-4"
    >
      <div>
        <h2 id="admin-listing-title" className="text-subsection-title">
          {ui("Listing oversight")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">
          {ui(
            "Inspect every portfolio, including drafts and listings awaiting provider approval.",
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
          options={["DRAFT", "ACTIVE", "RESERVED", "SOLD", "SUSPENDED"]}
        />
        <AdminFeedback
          loading={query.isPending}
          error={query.error}
          empty={query.data?.items.length === 0}
          retry={() => void query.refetch()}
        >
          <div className="divide-border divide-y">
            {query.data?.items.map((listing) => (
              <article
                key={listing.id}
                className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="bg-muted relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg">
                  {listing.media[0] ? (
                    <Image
                      src={listing.media[0].url}
                      alt=""
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  ) : (
                    <Building2 className="text-muted-foreground size-6" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">
                      {listing.title || ui("Untitled listing")}
                    </h3>
                    <AdminStatus status={listing.status} />
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs">
                    {listing.provider.businessName ||
                      listing.provider.user.email}{" "}
                    · {listing.city || ui("City not provided")}
                  </p>
                  <p className="mt-1 text-sm">
                    {listing.currency
                      ? formatPrice(
                          listing.price,
                          listing.currency,
                          ui.language,
                        )
                      : ui("Currency requires review")}
                    <span className="text-muted-foreground ml-2 text-xs">
                      {formatDate(listing.updatedAt, ui.language)}
                    </span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      onInspect({ kind: "listing", id: listing.id })
                    }
                  >
                    <Eye className="size-3.5" />
                    {ui("Inspect")}
                  </Button>
                  {listing.status !== "DRAFT" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onAction({
                          kind: "listing",
                          id: listing.id,
                          name: listing.title,
                          status: "DRAFT",
                        })
                      }
                    >
                      <FilePenLine className="size-3.5" />
                      {ui("Return to draft")}
                    </Button>
                  )}
                  {listing.status !== "SUSPENDED" && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        onAction({
                          kind: "listing",
                          id: listing.id,
                          name: listing.title,
                          status: "SUSPENDED",
                        })
                      }
                    >
                      <EyeOff className="size-3.5" />
                      {ui("Withdraw")}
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
