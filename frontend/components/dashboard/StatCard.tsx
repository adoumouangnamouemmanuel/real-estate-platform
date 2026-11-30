"use client";
import { UiText, useUi } from "@/components/common/UiText";
import type { LucideIcon } from "lucide-react";

import { AnimatedNumber } from "@/components/motion";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Sparkline } from "@/components/ui/sparkline";

/** A sparkline needs at least this many active (non-zero) days to show a real
 * shape — one or two isolated blips in an otherwise flat, zero-filled series
 * just get stretched to full height by the min-max-normalized line and read
 * as a dramatic spike, wildly overstating what's usually a single event. The
 * underlying data isn't wrong (see analyticsCalculations.ts's own "never
 * interpolated to look complete" rule) — this is purely about when rendering
 * it as a *trend* would mislead more than it informs. */
const MIN_ACTIVE_DAYS_FOR_TREND = 3;

function hasReadableTrend(trend: number[] | undefined): boolean {
  if (!trend || trend.length <= 1) return false;
  return trend.filter((value) => value > 0).length >= MIN_ACTIVE_DAYS_FOR_TREND;
}

interface StatCardProps {
  label: string;
  value: number;
  /** Formats the tweened value each frame (e.g. "3.7K", "66%") — defaults to a plain rounded number. */
  format?: (value: number) => string;
  icon?: LucideIcon;
  hint?: string;
  /** Optional recent-trend values, oldest first — rendered as a small sparkline. */
  trend?: number[];
  isLoading?: boolean;
}

/** The dashboard's one KPI-tile shape — reused for every stat across Home and Analytics. */
export function StatCard({
  label,
  value,
  format,
  icon: Icon,
  hint,
  trend,
  isLoading = false,
}: StatCardProps) {
  const ui = useUi();
  const hasTrend = Boolean(trend && trend.length > 1);
  const trendIsReadable = hasReadableTrend(trend);

  if (isLoading) {
    return (
      <Card className="workspace-stat">
        <CardContent className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-32" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="workspace-stat">
      <CardContent className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-muted-foreground text-sm font-medium">
            <UiText text={label} />
          </span>
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            <AnimatedNumber value={value} format={format} />
          </span>
          {hint && (
            <span className="text-muted-foreground text-xs">
              <UiText text={hint} />
            </span>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          {Icon && (
            <Icon
              className="bg-primary/8 text-primary size-10 rounded-xl p-2.5"
              aria-hidden
            />
          )}
          {trendIsReadable && trend ? (
            <Sparkline
              data={trend}
              className="text-primary h-6 w-16"
              ariaLabel={ui("{{label}} trend", { label: ui(label) })}
            />
          ) : (
            hasTrend && (
              <span className="text-muted-foreground text-right text-[10px] text-nowrap">
                <UiText text={"Not enough"} />
                <br />
                <UiText text={"activity yet"} />
              </span>
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}
