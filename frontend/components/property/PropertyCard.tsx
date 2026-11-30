"use client";

import {
  Bath,
  Bed,
  Building2,
  MapPin,
  Ruler,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { UiText, useUi } from "@/components/common/UiText";
import { FavoriteButton } from "@/components/property/FavoriteButton";
import { useFavoriteCount } from "@/hooks/useFavorites";
import { formatPrice } from "@/lib/formatters";
import { formatPropertyLocation } from "@/lib/propertyLocation";
import { getPrimaryMeasurement } from "@/lib/propertyMeasurements";
import { hasDemoPhotos } from "@/lib/demoImagery";
import { cn } from "@/lib/utils";
import type { Property } from "@/types";

const POPULAR_THRESHOLD = 100;
interface PropertyCardProps {
  property: Property;
  priority?: boolean;
  reason?: string;
  matchTags?: string[];
  variant?: "default" | "compact";
}
export function PropertyCard({
  property,
  priority = false,
  reason,
  matchTags,
  variant = "default",
}: PropertyCardProps) {
  const ui = useUi(),
    [activeIndex, setActiveIndex] = useState(0),
    [imageFailed, setImageFailed] = useState(false);
  const compact = variant === "compact";
  const cover =
      property.media[Math.min(activeIndex, property.media.length - 1)],
    measurement = getPrimaryMeasurement(property);
  const count = useFavoriteCount(property.id, property.favoriteCount ?? 0);
  function showPhoto(index: number) {
    setActiveIndex((index + property.media.length) % property.media.length);
    setImageFailed(false);
  }
  return (
    <article className="group relative min-w-0">
      <Link
        href={"/properties/" + property.slug}
        aria-label={property.title}
        className="focus-visible:ring-ring/50 flex h-full min-w-0 flex-col rounded-2xl outline-none focus-visible:ring-3"
      >
        <div className="bg-muted relative aspect-square overflow-hidden rounded-[20px]">
          {cover && !imageFailed ? (
            <Image
              key={cover.publicId}
              src={cover.url}
              alt={property.title}
              fill
              priority={priority}
              sizes={
                compact
                  ? "(min-width: 1536px) 16vw, (min-width: 1280px) 20vw, (min-width: 1024px) 24vw, 46vw"
                  : "(min-width: 1536px) 16vw, (min-width: 1280px) 20vw, (min-width: 1024px) 24vw, 46vw"
              }
              className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="text-muted-foreground flex h-full items-center justify-center">
              <Building2 className="size-9" aria-hidden />
            </div>
          )}
          <div className="absolute top-2.5 left-2.5 flex max-w-[calc(100%-1.5rem)] flex-col items-start gap-1.5">
            <span className="rounded-full bg-white/95 px-2.5 py-1 text-[0.625rem] font-semibold text-neutral-800 shadow-sm sm:text-xs">
              {ui(property.listingType === "SALE" ? "For Sale" : "For Rent")}
            </span>
          </div>
          {hasDemoPhotos(property.media) && (
            <span className="absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-md bg-black/70 px-2 py-1 text-[0.5625rem] leading-none text-white">
              <UiText text="Demo photos" />
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 pt-2.5">
          <p className="line-clamp-2 text-[0.8125rem] leading-[1.3] font-semibold tracking-tight sm:text-sm">
            {property.title}
          </p>
          <p className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs sm:text-sm">
            {!compact && (
              <MapPin
                className="hidden size-3.5 shrink-0 sm:block"
                aria-hidden
              />
            )}
            <span className="truncate">{formatPropertyLocation(property)}</span>
          </p>
          {!compact && (
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] sm:text-xs">
              {property.bedrooms !== undefined && (
                <span className="flex items-center gap-1">
                  <Bed className="size-3.5" aria-hidden />
                  {property.bedrooms}
                  <UiText text=" bd" />
                </span>
              )}
              {property.bathrooms !== undefined && (
                <span className="flex items-center gap-1">
                  <Bath className="size-3.5" aria-hidden />
                  {property.bathrooms}
                  <UiText text=" ba" />
                </span>
              )}
              {measurement && (
                <span className="flex items-center gap-1">
                  <Ruler className="size-3.5" aria-hidden />
                  {measurement.value} m²
                </span>
              )}
            </div>
          )}
          <p className="mt-auto pt-0.5 text-[0.75rem] font-medium sm:text-[0.8125rem]">
            {formatPrice(property.price, property.currency, ui.language)}
            {property.listingType === "RENT" && (
              <span className="text-muted-foreground ml-1 text-[0.6875rem] font-normal sm:text-xs">
                {property.rentPeriod
                  ? ui("/ {{period}}", { period: ui(property.rentPeriod) })
                  : ui("Rental period not provided")}
              </span>
            )}
          </p>
          {count >= POPULAR_THRESHOLD && (
            <span className="text-primary flex items-center gap-1 text-[0.6875rem] font-medium">
              <TrendingUp className="size-3" aria-hidden />
              <UiText text="Popular" />
            </span>
          )}
          {matchTags && matchTags.length > 0 ? (
            <p className="text-muted-foreground pt-1 text-xs">
              {matchTags.map((tag) => ui(tag)).join(" · ")}
              {reason && <span className="sr-only"> — {ui(reason)}</span>}
            </p>
          ) : (
            reason && (
              <p className="text-muted-foreground pt-1 text-xs italic">
                {reason}
              </p>
            )
          )}
        </div>
      </Link>
      <FavoriteButton
        propertyId={property.id}
        propertyTitle={property.title}
        appearance="overlay"
        className="absolute top-2 right-2 z-10"
      />
      {property.media.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <div className="absolute inset-x-2 top-1/2 flex -translate-y-1/2 justify-between opacity-0 transition-opacity group-focus-within:opacity-100 md:group-hover:opacity-100">
            {[
              {
                direction: -1,
                icon: ChevronLeft,
                label: "Previous photo of {{title}}",
              },
              {
                direction: 1,
                icon: ChevronRight,
                label: "Next photo of {{title}}",
              },
            ].map(({ direction, icon: Icon, label }) => (
              <button
                key={direction}
                type="button"
                onClick={() => showPhoto(activeIndex + direction)}
                aria-label={ui(label, { title: property.title })}
                className="pointer-events-auto flex size-9 items-center justify-center rounded-full border border-black/5 bg-white/95 text-neutral-800 shadow-sm transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-white"
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <div
            aria-hidden
            className={cn(
              "absolute inset-x-0 flex justify-center gap-1",
              hasDemoPhotos(property.media) ? "bottom-8" : "bottom-3",
            )}
          >
            {property.media.map((photo, index) => (
              <span
                key={photo.publicId}
                className={cn(
                  "size-1.5 rounded-full shadow-sm",
                  index === activeIndex ? "bg-white" : "bg-white/50",
                )}
              />
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
