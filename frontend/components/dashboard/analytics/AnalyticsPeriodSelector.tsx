"use client";
import { UiText } from "@/components/common/UiText";

import { ANALYTICS_PERIOD_OPTIONS } from "@/lib/analyticsFilters";
import type { AnalyticsPeriod } from "@/types";

interface AnalyticsPeriodSelectorProps {
  period: AnalyticsPeriod;
  onChange: (period: AnalyticsPeriod) => void;
}

/** A native `<select>`, matching every other filter control in this app — free keyboard support, nothing new to test. */
export function AnalyticsPeriodSelector({
  period,
  onChange,
}: AnalyticsPeriodSelectorProps) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor="analytics-period"
        className="text-muted-foreground text-xs"
      >
        <UiText text={"Period"} />
      </label>
      <select
        id="analytics-period"
        value={period}
        onChange={(event) => {
          const option = ANALYTICS_PERIOD_OPTIONS.find(
            (item) => item.value === event.target.value,
          );
          if (option) onChange(option.value);
        }}
        className="border-border bg-background min-h-12 max-w-full rounded-xl border px-4 text-sm"
      >
        {ANALYTICS_PERIOD_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            <UiText text={option.label} />
          </option>
        ))}
      </select>
    </div>
  );
}
