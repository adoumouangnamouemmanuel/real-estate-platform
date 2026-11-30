"use client";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Building2, ArrowUpRight } from "lucide-react";
import { useUi } from "@/components/common/UiText";
import { locationService } from "@/services/location.service";
import { cn } from "@/lib/utils";

export function LocationSuggestions({
  query,
  onSelect,
}: {
  query: string;
  onSelect: (value: string) => void;
}) {
  const ui = useUi();
  const locations = useQuery({
    queryKey: ["search-locations"],
    queryFn: ({ signal }) => locationService.getLocations(signal),
    staleTime: 300000,
  });
  const normalized = query.trim().toLocaleLowerCase();
  const suggestions = (locations.data ?? [])
    .flatMap((city) => [
      { id: city.id, label: city.name, query: city.name, city: "" },
      ...(normalized
        ? city.districts.map((district) => ({
            id: district.id,
            label: district.name,
            query: district.name,
            city: city.name,
          }))
        : []),
    ])
    .filter(
      (item) =>
        !normalized ||
        `${item.label} ${item.city}`.toLocaleLowerCase().includes(normalized),
    )
    .slice(0, 5);
  return (
    <div className="px-6 pt-5 pb-2">
      <p className="text-muted-foreground mb-3 text-xs font-medium">
        {ui("Cities and neighborhoods")}
      </p>
      {locations.isPending ? (
        <p role="status" className="text-muted-foreground py-5 text-sm">
          {ui("Loading locations…")}
        </p>
      ) : locations.isError ? (
        <p className="text-muted-foreground py-3 text-sm">
          {ui(
            "Location suggestions are unavailable. You can still search by name.",
          )}{" "}
          <button
            type="button"
            className="text-foreground underline"
            onClick={() => void locations.refetch()}
          >
            {ui("Try again")}
          </button>
        </p>
      ) : suggestions.length ? (
        suggestions.map((item, index) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.query)}
            className="hover:bg-muted focus-visible:ring-ring/50 flex min-h-16 w-full items-center gap-4 rounded-xl py-2 pr-2 text-left outline-none focus-visible:ring-3"
          >
            <span
              className={cn(
                "flex size-12 shrink-0 items-center justify-center rounded-xl",
                [
                  "bg-sky-100 text-sky-800",
                  "bg-amber-100 text-amber-800",
                  "bg-emerald-100 text-emerald-800",
                  "bg-violet-100 text-violet-800",
                  "bg-rose-100 text-rose-800",
                ][index % 5],
              )}
            >
              {item.city ? (
                <MapPin className="size-6" strokeWidth={1.5} />
              ) : (
                <Building2 className="size-6" strokeWidth={1.5} />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {item.label}
              </span>
              <span className="text-muted-foreground block truncate text-xs">
                {item.city ||
                  ui("Explore properties in {{city}}", { city: item.label })}
              </span>
            </span>
            <ArrowUpRight
              className="text-muted-foreground size-4"
              aria-hidden
            />
          </button>
        ))
      ) : (
        <p className="text-muted-foreground py-3 text-sm">
          {ui("Search for this location or property name.")}
        </p>
      )}
    </div>
  );
}
