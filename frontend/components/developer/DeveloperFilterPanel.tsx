"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { developerService } from "@/services";
import type { DeveloperSort, GetDevelopersParams } from "@/services";

interface DeveloperFilterPanelProps {
  filters: GetDevelopersParams;
  onApply: (filters: Partial<GetDevelopersParams>) => void;
}

const SORT_OPTIONS: { value: DeveloperSort; label: string }[] = [
  { value: "rating_desc", label: "Highest Rated" },
  { value: "listings_desc", label: "Most Listings" },
  { value: "name_asc", label: "Name A–Z" },
];

const SELECT_CLASSNAME =
  "border-border bg-background h-8 rounded-md border px-2 text-sm";
const INPUT_CLASSNAME =
  "border-border bg-background h-8 w-48 rounded-md border px-2 text-sm";

/** Same interaction pattern as FilterPanel (uncontrolled keyword, key-remounted on external change). */
export function DeveloperFilterPanel({
  filters,
  onApply,
}: DeveloperFilterPanelProps) {
  const ui = useUi();
  const locations = useQuery({
    queryKey: ["provider-locations"],
    queryFn: ({ signal }) => developerService.getCities(signal),
    staleTime: 300000,
  });
  const cities = [
    ...new Set([
      ...(locations.data ?? []),
      ...(filters.city ? [filters.city] : []),
    ]),
  ];
  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const q = (formData.get("q") as string).trim();
    onApply({ q: q || undefined });
  }

  return (
    <form
      key={filters.q ?? ""}
      onSubmit={handleSubmit}
      className="border-border bg-card grid grid-cols-1 items-end gap-4 rounded-3xl border p-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="dev-filter-q" className="text-muted-foreground text-xs">
          <UiText text={"Keyword"} />
        </label>
        <input
          id="dev-filter-q"
          name="q"
          type="text"
          defaultValue={filters.q ?? ""}
          placeholder={ui("Company name, city…")}
          className={INPUT_CLASSNAME}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="dev-filter-city"
          className="text-muted-foreground text-xs"
        >
          <UiText text={"Location"} />
        </label>
        <select
          id="dev-filter-city"
          value={filters.city ?? ""}
          onChange={(event) =>
            onApply({ city: event.target.value || undefined })
          }
          className={SELECT_CLASSNAME}
        >
          <option value="">
            <UiText text={"All locations"} />
          </option>
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
        {locations.isError && (
          <div className="text-muted-foreground text-xs">
            <UiText text="Locations are temporarily unavailable. You can still search by name." />
            <button
              type="button"
              className="text-primary ml-1 underline"
              onClick={() => void locations.refetch()}
            >
              <UiText text="Retry" />
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <label
          htmlFor="dev-filter-sort"
          className="text-muted-foreground text-xs"
        >
          <UiText text={"Sort by"} />
        </label>
        <select
          id="dev-filter-sort"
          value={filters.sort ?? "rating_desc"}
          onChange={(event) =>
            onApply({ sort: event.target.value as DeveloperSort })
          }
          className={SELECT_CLASSNAME}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              <UiText text={option.label} />
            </option>
          ))}
        </select>
      </div>

      <Button type="submit" size="sm">
        <UiText text={"Apply"} />
      </Button>
    </form>
  );
}
