"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { Info, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { CategoryNavigation } from "@/components/search/CategoryNavigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

import { FilterChips } from "@/components/common/FilterChips";
import { Pagination } from "@/components/common/Pagination";
import { AnimatedNumber } from "@/components/motion";
import { PropertyGrid } from "@/components/property/PropertyGrid";
import { FilterPanel } from "@/components/search/FilterPanel";
import { SortSelect } from "@/components/search/SortSelect";
import { useFilterNavigation } from "@/hooks/useFilterNavigation";
import { useProperties } from "@/hooks/useProperties";
import {
  BEDROOM_CATEGORIES,
  buildPropertyFilterChips,
  hasMixedPriceComparison,
} from "@/lib/propertyFilters";
import type { GetPropertiesParams } from "@/services";

interface PropertiesViewProps {
  filters: GetPropertiesParams;
  heading: string;
  /** Category label above the heading. Omitted on /search, where the query is the context. */
  eyebrow?: string;
  /** Orientation copy. Omitted where the result count already says everything true. */
  lede?: string;
  emptyDescription?: string;
}

/**
 * Shared by /properties and /search — both are the same paginated, filtered listing, just with
 * different headings and entry points. Every piece of state (page, filters) lives in the URL via
 * the page.tsx searchParams prop and router.push here, not local state, so pagination can never
 * silently drop the active filters and vice versa.
 */
export function PropertiesView({
  filters,
  heading,
  emptyDescription,
}: PropertiesViewProps) {
  const ui = useUi();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { data, isLoading, isError, error, refetch } = useProperties(filters);
  const updateParams = useFilterNavigation<GetPropertiesParams>();

  function handleFilterChange(partial: Partial<GetPropertiesParams>) {
    const next = { ...filters, ...partial, page: 1 };
    if (next.category && !BEDROOM_CATEGORIES.includes(next.category))
      next.minBedrooms = undefined;
    updateParams(next);
  }

  function handleRemoveFilter(key: keyof GetPropertiesParams) {
    handleFilterChange({ [key]: undefined });
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="container-page pt-6">
        <h1 className="text-xl font-semibold tracking-tight">
          <UiText text={heading} />
        </h1>
      </header>

      <div className="container-page page-section flex flex-col gap-6">
        <div className="border-border flex min-w-0 items-center gap-4 border-b">
          <div className="min-w-0 flex-1">
            <CategoryNavigation
              variant="pills"
              value={filters.category}
              onChange={(category) => handleFilterChange({ category })}
            />
          </div>
          <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
            <DialogTrigger
              render={
                <Button
                  variant="outline"
                  className="shrink-0 gap-2 rounded-xl"
                />
              }
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              <UiText text="Filters" />
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>
                  <UiText text="Filters" />
                </DialogTitle>
                <DialogDescription>
                  <UiText text="Find the space that fits your plans." />
                </DialogDescription>
              </DialogHeader>
              <FilterPanel
                filters={filters}
                onApply={handleFilterChange}
                onApplied={() => setFiltersOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
        <FilterChips
          chips={buildPropertyFilterChips(filters, ui.language)}
          onRemove={handleRemoveFilter}
        />

        {/* The bar that ties the filters to the grid: what the current filters
            actually returned, and the one control that reorders it. Before this
            existed the count was stranded up in the page header, where it read
            as static page furniture rather than as a live response to the
            filters directly above it. */}
        <div className="border-border/60 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
          <p
            className="text-muted-foreground text-sm"
            aria-live="polite"
            aria-atomic="true"
          >
            {data ? (
              <>
                <AnimatedNumber value={data.total} />
                {data.total === 1 ? ui(" listing") : ui(" listings")}
              </>
            ) : (
              ui("Loading listings")
            )}
          </p>
          <SortSelect
            value={filters.sort}
            onChange={(sort) => handleFilterChange({ sort })}
          />
        </div>

        {hasMixedPriceComparison(filters) && (
          <p className="text-muted-foreground border-border flex items-start gap-2 border-l-2 py-1 pl-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <UiText
                text={
                  "Sale prices and monthly rents are being ordered together."
                }
              />{" "}
              <button
                type="button"
                onClick={() => handleFilterChange({ listingType: "SALE" })}
                className="text-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-2 outline-none focus-visible:ring-3"
              >
                <UiText text={"Show sales only"} />
              </button>{" "}
              <UiText text={"or"} />{" "}
              <button
                type="button"
                onClick={() => handleFilterChange({ listingType: "RENT" })}
                className="text-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-2 outline-none focus-visible:ring-3"
              >
                <UiText text={"rentals only"} />
              </button>{" "}
              <UiText text={"to compare like with like."} />
            </span>
          </p>
        )}

        <PropertyGrid
          onRetry={() => void refetch()}
          properties={data?.items ?? []}
          isLoading={isLoading}
          isError={isError}
          error={error}
          emptyDescription={emptyDescription}
        />

        {data && data.totalPages > 1 && (
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onPageChange={(page) => updateParams({ ...filters, page })}
          />
        )}
      </div>
    </div>
  );
}
