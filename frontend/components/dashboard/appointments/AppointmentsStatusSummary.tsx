"use client";
import { UiText } from "@/components/common/UiText";
import { useUi } from "@/components/common/UiText";

import { Skeleton } from "@/components/ui/skeleton";
import { useAppointmentStatusCounts } from "@/hooks/useAppointments";
import { APPOINTMENT_STATUS_OPTIONS } from "@/lib/appointmentFilters";
import { cn } from "@/lib/utils";
import type { AppointmentStatus } from "@/types";

interface AppointmentsStatusSummaryProps {
  activeStatus?: AppointmentStatus;
  onSelectStatus: (status: AppointmentStatus | undefined) => void;
}

/**
 * A quick-glance count per status across every appointment (not just the current
 * page), doubling as a one-click status filter — mirrors ListingsStatusSummary.
 */
export function AppointmentsStatusSummary({
  activeStatus,
  onSelectStatus,
}: AppointmentsStatusSummaryProps) {
  const ui = useUi();
  const { data: counts, isLoading } = useAppointmentStatusCounts();

  if (isLoading || !counts) {
    return (
      <div className="workspace-status-grid grid auto-cols-[minmax(8rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-3 sm:overflow-visible xl:grid-cols-6">
        {APPOINTMENT_STATUS_OPTIONS.map((option) => (
          <Skeleton key={option.value} className="h-7 w-24 rounded-full" />
        ))}
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={ui("Filter by status")}
      className="workspace-status-grid grid auto-cols-[minmax(8rem,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-3 sm:overflow-visible xl:grid-cols-6"
    >
      {APPOINTMENT_STATUS_OPTIONS.map((option) => {
        const isActive = activeStatus === option.value;

        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelectStatus(isActive ? undefined : option.value)}
            className={cn(
              "flex min-h-20 flex-col items-start justify-between gap-3 rounded-2xl border p-4 text-left text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground border-primary"
                : "border-border bg-background hover:bg-muted",
            )}
          >
            <UiText text={option.label} />{" "}
            <span
              className={cn(
                "text-2xl font-semibold tabular-nums",
                isActive
                  ? "text-primary-foreground/80"
                  : "text-muted-foreground",
              )}
            >
              {counts[option.value]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
