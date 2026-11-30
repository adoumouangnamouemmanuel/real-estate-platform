"use client";
import { UiText } from "@/components/common/UiText";

import type { PropertySort } from "@/services";

const SORT_OPTIONS: { value: PropertySort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

interface SortSelectProps {
  value: PropertySort | undefined;
  onChange: (sort: PropertySort) => void;
}

/**
 * Extracted from FilterPanel: sorting is a view control, not a filter. It
 * changes the order of the same result set rather than which properties are in
 * it, so it belongs beside the result count above the grid — not inside a panel
 * whose other controls all narrow the catalogue, and not represented as a
 * removable FilterChip.
 *
 * The applied sort value and its `onChange` contract are unchanged.
 */
export function SortSelect({ value, onChange }: SortSelectProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <label
        htmlFor="filter-sort"
        className="text-muted-foreground shrink-0 text-sm"
      >
        <UiText text={"Sort by"} />
      </label>
      <select
        id="filter-sort"
        value={value ?? "newest"}
        onChange={(event) => {
          const option = SORT_OPTIONS.find(
            (option) => option.value === event.target.value,
          );
          if (option) onChange(option.value);
        }}
        className="border-border bg-background hover:border-foreground/30 focus-visible:ring-ring/50 h-11 max-w-full min-w-0 rounded-xl border px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            <UiText text={option.label} />
          </option>
        ))}
      </select>
    </div>
  );
}
