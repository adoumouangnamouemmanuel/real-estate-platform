"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { motion } from "framer-motion";
import { useState } from "react";

import { EmptyState } from "@/components/common/EmptyState";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { APPOINTMENT_STATUS_LABEL } from "@/components/dashboard/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DURATION_SLOW, EASE_CINEMATIC } from "@/lib/motion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppointmentFunnel } from "@/types";

interface AppointmentFunnelChartProps {
  funnel: AppointmentFunnel | undefined;
  isLoading: boolean;
}

/**
 * The one real chart on this page (see the Phase 6.7 design review): a
 * funnel is the one place a chart beats a table, since the *shape* of
 * drop-off across ordered stages is the insight. A "View as table" toggle
 * renders the identical data as an actual `<table>` — not a hidden
 * screen-reader-only duplicate, a fully visible equal representation, for
 * anyone (sighted or not) who wants exact numbers over a shape. The bar
 * chart's own bars are decorative (`aria-hidden`); the label and count next
 * to each one are plain visible text, already in natural reading order, so
 * nothing but the pure visual fill is ever hidden from assistive tech.
 */
export function AppointmentFunnelChart({
  funnel,
  isLoading,
}: AppointmentFunnelChartProps) {
  const ui = useUi();
  const [view, setView] = useState<"chart" | "table">("chart");

  const maxCount = Math.max(
    1,
    ...(funnel?.stages.map((stage) => stage.count) ?? []),
  );

  return (
    <DashboardSection
      title={ui("Appointment Funnel")}
      description={ui("Requested viewings and how they resolved this period.")}
      action={
        !isLoading &&
        funnel &&
        funnel.totalRequested > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setView(view === "chart" ? "table" : "chart")}
          >
            {view === "chart" ? ui("View as table") : ui("View as chart")}
          </Button>
        )
      }
    >
      {isLoading || !funnel ? (
        <Skeleton className="h-48 w-full" />
      ) : funnel.totalRequested === 0 ? (
        <EmptyState
          title={ui("No appointments requested this period")}
          description={ui(
            "Try a longer period, or check back once requests come in.",
          )}
        />
      ) : view === "table" ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <UiText text={"Stage"} />
              </TableHead>
              <TableHead className="text-right">
                <UiText text={"Count"} />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {funnel.stages.map((stage) => (
              <TableRow key={stage.status}>
                <TableCell>
                  <UiText text={APPOINTMENT_STATUS_LABEL[stage.status]} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {stage.count}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <div className="flex flex-col gap-3">
          {funnel.stages.map((stage) => (
            <div
              key={stage.status}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex"
            >
              <span className="text-muted-foreground text-sm sm:w-28 sm:shrink-0">
                <UiText text={APPOINTMENT_STATUS_LABEL[stage.status]} />
              </span>
              <div className="bg-muted col-span-2 row-start-2 h-3 min-w-0 flex-1 overflow-hidden rounded-full sm:h-6">
                <motion.div
                  aria-hidden
                  className="bg-primary h-full rounded-md"
                  initial={{ width: 0 }}
                  animate={{ width: `${(stage.count / maxCount) * 100}%` }}
                  transition={{ duration: DURATION_SLOW, ease: EASE_CINEMATIC }}
                />
              </div>
              <span className="col-start-2 row-start-1 shrink-0 text-right text-sm tabular-nums sm:w-8">
                {stage.count}
              </span>
            </div>
          ))}
        </div>
      )}
    </DashboardSection>
  );
}
