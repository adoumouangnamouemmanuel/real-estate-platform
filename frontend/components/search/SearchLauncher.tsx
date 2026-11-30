"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { useUi } from "@/components/common/UiText";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SearchBar, type SearchBarFilters } from "./SearchBar";
import { PROPERTY_CATEGORIES } from "@/constants/categories";
import { cn } from "@/lib/utils";

export function SearchLauncher({
  expanded = false,
  initialFilters = {},
}: {
  expanded?: boolean;
  initialFilters?: SearchBarFilters;
}) {
  const ui = useUi(),
    [open, setOpen] = useState(false);
  const summary = initialFilters.q || initialFilters.city;
  const category = PROPERTY_CATEGORIES.find(
    (option) => option.value === initialFilters.category,
  );
  return (
    <>
      {expanded && (
        <div className="hidden w-full pb-7 lg:block">
          <SearchBar
            key={JSON.stringify(initialFilters)}
            initialFilters={initialFilters}
          />
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          aria-label={ui("Open property search")}
          className={cn(
            "border-border bg-background focus-visible:ring-ring/50 flex min-h-14 w-full min-w-0 items-center gap-3 rounded-full border px-5 text-left shadow-[0_3px_12px_-3px_rgba(0,0,0,0.16)] transition-shadow outline-none hover:shadow-md focus-visible:ring-3 lg:min-h-12 lg:max-w-[510px] lg:px-2 lg:pl-6",
            expanded && "lg:hidden",
          )}
        >
          <Search
            className="size-4 shrink-0 lg:hidden"
            strokeWidth={2.3}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold lg:hidden">
            {summary || ui("Start your property search")}
          </span>
          <span className="hidden min-w-0 flex-1 items-center justify-center divide-x lg:flex">
            <span className="truncate pr-4 text-[0.8125rem] font-semibold">
              {summary || ui("Any location")}
            </span>
            <span className="px-4 text-[0.8125rem] font-semibold">
              {ui(
                initialFilters.listingType === "SALE"
                  ? "For Sale"
                  : initialFilters.listingType === "RENT"
                    ? "For Rent"
                    : "Buy or rent",
              )}
            </span>
            <span className="text-muted-foreground truncate px-4 text-[0.8125rem]">
              {ui(category?.label || "Any type")}
            </span>
          </span>
          <span className="bg-primary text-primary-foreground hidden size-9 shrink-0 items-center justify-center rounded-full lg:flex">
            <Search className="size-4" aria-hidden />
          </span>
        </DialogTrigger>
        <DialogContent className="top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:top-1/2 sm:left-1/2 sm:h-[min(820px,92dvh)] sm:max-w-[560px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl [&_[data-slot=dialog-close]]:size-11">
          <DialogHeader className="shrink-0 px-6 pt-6 pr-16 pb-5">
            <DialogTitle className="text-base font-semibold">
              {ui("Find your next property")}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {ui("Search by location, sale or rent, property type and price.")}
            </DialogDescription>
          </DialogHeader>
          <SearchBar
            key={`${JSON.stringify(initialFilters)}-${open}`}
            mode="panel"
            initialFilters={initialFilters}
            onSubmitted={() => setOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
