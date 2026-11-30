"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useUi } from "@/components/common/UiText";
import { PROPERTY_CATEGORIES } from "@/constants/categories";
import type { GetPropertiesParams } from "@/services";
import { LocationSuggestions } from "./LocationSuggestions";
import { cn } from "@/lib/utils";

export type SearchBarFilters = Pick<
  GetPropertiesParams,
  "q" | "city" | "listingType" | "category" | "minPrice" | "maxPrice"
>;
interface SearchBarProps {
  variant?: "solid" | "glass";
  initialFilters?: SearchBarFilters;
  mode?: "inline" | "panel";
  onSubmitted?: () => void;
}

export function SearchBar({
  variant = "solid",
  initialFilters = {},
  mode = "inline",
  onSubmitted,
}: SearchBarProps) {
  const ui = useUi(),
    router = useRouter(),
    id = useId(),
    panel = mode === "panel";
  const [query, setQuery] = useState(
    initialFilters.q ?? initialFilters.city ?? "",
  );
  const [listingType, setListingType] = useState(
    initialFilters.listingType ?? "",
  );
  const [category, setCategory] = useState(initialFilters.category ?? "");
  const [minPrice, setMinPrice] = useState(
    initialFilters.minPrice?.toString() ?? "",
  );
  const [maxPrice, setMaxPrice] = useState(
    initialFilters.maxPrice?.toString() ?? "",
  );
  const [error, setError] = useState("");
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalidPrice =
      [minPrice, maxPrice].some(
        (value) =>
          value !== "" &&
          (!Number.isFinite(Number(value)) || Number(value) < 0),
      ) ||
      Array.from(
        event.currentTarget.querySelectorAll<HTMLInputElement>(
          'input[type="number"]',
        ),
      ).some((input) => input.validity.badInput);
    if (invalidPrice) {
      setError("Enter a valid non-negative price.");
      return;
    }
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setError("Maximum price must be greater than or equal to minimum price.");
      return;
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (listingType) params.set("listingType", listingType);
    if (category) params.set("category", category);
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    const search = params.toString().replace(/\+/g, "%20");
    router.push("/search" + (search ? "?" + search : ""));
    onSubmitted?.();
  }
  const controls = (
    <>
      <div
        className={
          panel ? "flex flex-col gap-3" : "search-segment min-w-0 flex-1"
        }
      >
        <label
          htmlFor={id + "-type"}
          className="mb-1 block text-xs font-semibold"
        >
          {ui("Looking to")}
        </label>
        <select
          id={id + "-type"}
          aria-label={ui("Listing type")}
          value={listingType}
          onChange={(event) =>
            setListingType(
              event.target.value === "SALE" || event.target.value === "RENT"
                ? event.target.value
                : "",
            )
          }
          className={
            panel
              ? "border-border bg-background focus-visible:outline-primary h-12 w-full rounded-xl border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm"
              : "text-muted-foreground w-full min-w-0 bg-transparent text-sm outline-none"
          }
        >
          <option value="">{ui("Buy or rent")}</option>
          <option value="SALE">{ui("For Sale")}</option>
          <option value="RENT">{ui("For Rent")}</option>
        </select>
      </div>
      <div
        className={
          panel ? "flex flex-col gap-3" : "search-segment min-w-0 flex-1"
        }
      >
        <label
          htmlFor={id + "-category"}
          className="mb-1 block text-xs font-semibold"
        >
          {ui("Property type")}
        </label>
        <select
          id={id + "-category"}
          value={category}
          onChange={(event) =>
            setCategory(
              PROPERTY_CATEGORIES.find(
                (option) => option.value === event.target.value,
              )?.value ?? "",
            )
          }
          className={
            panel
              ? "border-border bg-background focus-visible:outline-primary h-12 w-full rounded-xl border px-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 sm:text-sm"
              : "text-muted-foreground w-full min-w-0 bg-transparent text-sm outline-none"
          }
        >
          <option value="">{ui("Any type")}</option>
          {PROPERTY_CATEGORIES.map((option) => (
            <option key={option.value} value={option.value}>
              {ui(option.label)}
            </option>
          ))}
        </select>
      </div>
    </>
  );
  const location = (
    <div className={panel ? "px-6 pt-2" : "search-segment min-w-0 flex-[1.5]"}>
      <label
        htmlFor={id + "-query"}
        className={
          panel
            ? "mb-3 block text-xl font-semibold tracking-tight"
            : "mb-1 block text-xs font-semibold"
        }
      >
        {ui("Location")}
      </label>
      <div
        className={
          panel
            ? "border-foreground focus-within:ring-primary flex h-14 items-center gap-3 rounded-xl border px-4 focus-within:ring-2"
            : ""
        }
      >
        {panel && <Search className="size-5 shrink-0" aria-hidden />}
        <input
          id={id + "-query"}
          aria-label={ui("Search by city, neighborhood, or property name")}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={ui("City, neighborhood or property")}
          autoComplete="off"
          className={cn(
            "placeholder:text-muted-foreground w-full min-w-0 bg-transparent outline-none",
            panel ? "text-base" : "text-sm",
          )}
        />
      </div>
    </div>
  );
  if (panel)
    return (
      <form
        onSubmit={submit}
        noValidate
        role="search"
        className="flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        <div className="min-h-0 flex-1 overflow-y-auto pb-6">
          {location}
          <LocationSuggestions query={query} onSelect={setQuery} />
          <div className="border-border mx-6 mt-4 grid grid-cols-2 gap-4 border-t pt-5">
            {controls}
          </div>
          <fieldset className="border-border mx-6 mt-6 grid grid-cols-2 gap-4 border-t pt-4">
            <legend className="px-1 text-sm font-semibold">
              {ui("Price range")}
            </legend>
            {[
              { label: "Min price", value: minPrice, set: setMinPrice },
              { label: "Max price", value: maxPrice, set: setMaxPrice },
            ].map(({ label, value, set }, index) => (
              <label
                key={label}
                className="text-muted-foreground flex flex-col gap-2 text-xs"
              >
                {ui(label)}
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={value}
                  onChange={(event) => {
                    set(event.target.value);
                    setError("");
                  }}
                  className="border-border bg-background text-foreground h-12 min-w-0 rounded-xl border px-3 text-base sm:text-sm"
                  inputMode="decimal"
                  placeholder={ui(index ? "No maximum" : "No minimum")}
                />
              </label>
            ))}
          </fieldset>
          {error && (
            <p role="alert" className="text-destructive px-6 pt-4 text-sm">
              {ui(error)}
            </p>
          )}
        </div>
        <div className="border-border bg-background flex shrink-0 items-center justify-between gap-4 border-t px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setListingType("");
              setCategory("");
              setMinPrice("");
              setMaxPrice("");
              setError("");
            }}
            className="min-h-12 rounded-lg text-sm font-semibold underline underline-offset-4"
          >
            {ui("Clear all")}
          </button>
          <button
            type="submit"
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex min-h-12 items-center gap-3 rounded-xl px-7 text-sm font-semibold"
          >
            <Search className="size-4" />
            {ui("Search")}
          </button>
        </div>
      </form>
    );
  return (
    <form
      onSubmit={submit}
      noValidate
      role="search"
      className={cn(
        "search-bar border-border bg-background text-foreground focus-within:ring-ring/50 mx-auto flex w-full max-w-[850px] items-center rounded-full border p-2 text-left shadow-[0_5px_24px_-8px_rgba(0,0,0,0.20)] focus-within:ring-3",
        variant === "glass" && "focus-within:ring-white/70",
      )}
    >
      {location}
      {controls}
      <button
        type="submit"
        aria-label={ui("Search")}
        className="bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:ring-ring m-1 flex size-14 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3"
      >
        <Search className="size-6" strokeWidth={2.2} />
      </button>
    </form>
  );
}
