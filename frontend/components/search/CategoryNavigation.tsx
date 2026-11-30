"use client";

import Link from "next/link";
import {
  Building2,
  House,
  Trees,
  Store,
  BriefcaseBusiness,
  LayoutGrid,
} from "lucide-react";
import {
  PROPERTY_CATEGORIES,
  type PropertyCategory,
} from "@/constants/categories";
import { useUi } from "@/components/common/UiText";
import { cn } from "@/lib/utils";

const icons = {
  apartment: Building2,
  house: House,
  land: Trees,
  commercial: Store,
  office: BriefcaseBusiness,
};

export function CategoryNavigation({
  value,
  onChange,
  variant = "tabs",
}: {
  value?: PropertyCategory;
  variant?: "tabs" | "pills";
  onChange?: (category: PropertyCategory | undefined) => void;
}) {
  const ui = useUi();
  const options = [
    { value: undefined, label: "All properties", icon: LayoutGrid },
    ...PROPERTY_CATEGORIES.map((category) => ({
      ...category,
      icon: icons[category.value],
    })),
  ];
  return (
    <div
      aria-label={ui("Property categories")}
      className={cn(
        "flex min-w-0 overflow-x-auto overscroll-x-contain",
        variant === "pills"
          ? "[scrollbar-width:none] gap-2 py-2"
          : "gap-6 sm:gap-9",
      )}
    >
      {options.map(({ value: category, label, icon: Icon }) => {
        const active = category === value;
        const content = (
          <>
            <Icon
              className={variant === "pills" ? "size-4" : "size-6"}
              strokeWidth={1.6}
              aria-hidden
            />
            <span className="text-xs font-semibold whitespace-nowrap">
              {ui(label)}
            </span>
          </>
        );
        const className = cn(
          "focus-visible:ring-ring/50 flex shrink-0 items-center justify-center gap-2 outline-none transition-colors focus-visible:ring-3",
          variant === "pills"
            ? "min-h-9 rounded-full border px-3.5 text-xs shadow-sm"
            : "min-h-20 flex-col border-b-2 px-1 pt-2 pb-3",
          active
            ? variant === "pills"
              ? "border-foreground bg-muted/50 text-foreground"
              : "border-foreground text-foreground"
            : "border-border text-muted-foreground hover:text-foreground",
        );
        return onChange ? (
          <button
            key={category ?? "all"}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(category)}
            className={className}
          >
            {content}
          </button>
        ) : (
          <Link
            key={category ?? "all"}
            href={category ? `/properties?category=${category}` : "/properties"}
            className={className}
          >
            {content}
          </Link>
        );
      })}
    </div>
  );
}
