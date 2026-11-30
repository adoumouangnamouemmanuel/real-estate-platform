"use client";
import { useState } from "react";
import { RefreshCw, Search, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/common/Pagination";
import { StatusBadge } from "@/components/dashboard/StatusBadge";
import { useUi } from "@/components/common/UiText";
import { getErrorMessage } from "@/lib/errors";

const labels: Record<string, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  SUSPENDED: "Suspended",
  ACTIVE: "Active",
  DRAFT: "Draft",
  RESERVED: "Reserved",
  SOLD: "Sold",
  OPEN: "Open",
  UNDER_REVIEW: "Under review",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};
export function AdminStatus({ status }: { status: string }) {
  const ui = useUi();
  return (
    <StatusBadge
      label={ui(labels[status] ?? status)}
      tone={
        ["APPROVED", "ACTIVE", "RESOLVED"].includes(status)
          ? "positive"
          : ["PENDING", "OPEN", "UNDER_REVIEW"].includes(status)
            ? "warning"
            : status === "SUSPENDED"
              ? "danger"
              : "muted"
      }
    />
  );
}
export function AdminFeedback({
  loading,
  error,
  retry,
  empty,
  children,
}: {
  loading?: boolean;
  error?: unknown;
  retry: () => void;
  empty?: boolean;
  children: React.ReactNode;
}) {
  const ui = useUi();
  if (loading)
    return (
      <div role="status" className="flex flex-col gap-3 p-6">
        <span className="sr-only">{ui("Loading…")}</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-muted h-16 animate-pulse rounded-lg" />
        ))}
      </div>
    );
  if (error)
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 p-10 text-center"
      >
        <p>{ui(getErrorMessage(error))}</p>
        <Button variant="outline" onClick={retry}>
          <RefreshCw className="size-4" />
          {ui("Retry")}
        </Button>
      </div>
    );
  if (empty)
    return (
      <div className="text-muted-foreground flex flex-col items-center gap-2 px-6 py-14 text-center">
        <Inbox className="mb-1 size-8" aria-hidden />
        <p className="text-foreground font-medium">
          {ui("Nothing to review here")}
        </p>
        <p className="text-sm">
          {ui("Try different filters or return when new records arrive.")}
        </p>
      </div>
    );
  return children;
}
export function AdminSearch({
  value,
  onChange,
  status,
  onStatusChange,
  options,
}: {
  value: string;
  onChange: (q: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
  options: string[];
}) {
  const ui = useUi();
  const [draft, setDraft] = useState(value);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onChange(draft.trim());
      }}
      className="border-border flex flex-col gap-3 border-b p-4 sm:flex-row"
    >
      <div className="relative flex-1">
        <Search
          className="text-muted-foreground absolute top-2.5 left-3 size-4"
          aria-hidden
        />
        <Input
          className="pl-9"
          value={draft}
          maxLength={100}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={ui("Search administration records")}
          placeholder={ui("Search by name, title or email…")}
        />
      </div>
      <select
        aria-label={ui("Filter by status")}
        value={status}
        onChange={(event) => onStatusChange(event.target.value)}
        className="border-input bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm outline-none focus-visible:ring-2"
      >
        <option value="">{ui("All statuses")}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {ui(labels[option] ?? option)}
          </option>
        ))}
      </select>
      <Button type="submit" variant="outline">
        {ui("Search")}
      </Button>
    </form>
  );
}
export function AdminPager({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const ui = useUi();
  return (
    <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4">
      <p className="text-muted-foreground text-xs">
        {ui(total === 1 ? "{{count}} record" : "{{count}} records", {
          count: total,
        })}
      </p>
      <Pagination
        page={page}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
}
