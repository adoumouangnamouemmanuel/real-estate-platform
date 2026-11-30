"use client";

import {
  ArrowLeft,
  Bath,
  Bed,
  Ruler,
  ShieldCheck,
  ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import { UiText, useUi } from "@/components/common/UiText";
import { ViewingRequestForm } from "@/components/property/ViewingRequestForm";
import { ReportIssue } from "@/components/common/ReportIssue";
import { ShareButton } from "@/components/common/ShareButton";
import { WhatsAppCTA } from "@/components/common/WhatsAppCTA";
import { DeveloperInfoCard } from "@/components/developer/DeveloperInfoCard";
import { FavoriteButton } from "@/components/property/FavoriteButton";
import { PropertyAmenities } from "@/components/property/PropertyAmenities";
import { PropertyCard } from "@/components/property/PropertyCard";
import { PropertyLocation } from "@/components/property/PropertyLocation";
import { PropertySpecifications } from "@/components/property/PropertySpecifications";
import { PropertyMediaGallery } from "@/components/property/PropertyMediaGallery";
import { hasDemoPhotos } from "@/lib/demoImagery";
import { ROUTES } from "@/constants/routes";
import { isFeatureEnabled } from "@/constants/features";
import { formatPrice } from "@/lib/formatters";
import { getPrimaryMeasurement } from "@/lib/propertyMeasurements";
import { formatPropertyLocation } from "@/lib/propertyLocation";
import {
  rankSimilarProperties,
  type ScoredProperty,
} from "@/lib/similarProperties";
import { buildWhatsAppMessage } from "@/lib/whatsapp";
import type { PropertyDetail } from "@/types";

interface PropertyDetailViewProps {
  property: PropertyDetail;
  relatedProperties: ScoredProperty[];
}
export function PropertyDetailView({
  property,
  relatedProperties,
}: PropertyDetailViewProps) {
  const ui = useUi(),
    measurement = getPrimaryMeasurement(property);
  const related =
    ui.language === "fr"
      ? rankSimilarProperties(
          property,
          relatedProperties,
          relatedProperties.length,
          ui.language,
        )
      : relatedProperties;
  const price = formatPrice(property.price, property.currency, ui.language);
  return (
    <div className="property-detail container-page flex flex-col gap-0 pb-7 md:gap-7 md:py-7">
      <header className="bg-background relative z-10 order-2 -mx-6 -mt-5 flex flex-col gap-4 rounded-t-3xl px-6 pt-6 pb-7 md:order-1 md:mx-0 md:mt-0 md:rounded-none md:p-0">
        <Link
          href="/properties"
          className="text-muted-foreground hover:text-foreground hidden w-fit items-center gap-2 rounded-full text-xs font-medium md:flex"
        >
          <ArrowLeft className="size-4" aria-hidden />
          <UiText text="Back to properties" />
        </Link>
        <h1 className="max-w-4xl text-2xl leading-tight font-semibold tracking-[-0.045em] sm:text-[2rem]">
          {property.title}
        </h1>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="bg-muted rounded-full px-3 py-1.5 text-xs font-semibold">
              {ui(property.listingType === "SALE" ? "For Sale" : "For Rent")}
            </span>
            <a
              href="#property-location"
              className="text-muted-foreground focus-visible:ring-ring/50 rounded-sm underline underline-offset-4 focus-visible:ring-3"
            >
              {formatPropertyLocation(property)}
            </a>
          </div>
          <div className="hidden items-center gap-2 md:flex">
            <FavoriteButton
              propertyId={property.id}
              propertyTitle={property.title}
              size="lg"
            />
            <ShareButton
              title={property.title}
              className="size-11 rounded-full"
            />
          </div>
        </div>
        {hasDemoPhotos(property.media) && (
          <p className="text-muted-foreground text-[0.6875rem] leading-relaxed md:hidden">
            <UiText text="Illustrative demo photos — these do not show the listed property." />
          </p>
        )}
      </header>
      <div className="relative order-1 -mx-6 md:order-2 md:mx-0">
        <PropertyMediaGallery media={property.media} title={property.title} />
        <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-center justify-between md:hidden">
          <Link
            href="/properties"
            aria-label={ui("Back to properties")}
            className="pointer-events-auto flex size-11 items-center justify-center rounded-full border border-black/5 bg-white/95 text-neutral-900 shadow-sm"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <div className="pointer-events-auto flex items-center gap-2">
            <ShareButton
              title={property.title}
              className="size-11 rounded-full border-black/5 bg-white text-neutral-900"
            />
            <FavoriteButton
              propertyId={property.id}
              propertyTitle={property.title}
              size="lg"
              className="bg-white text-neutral-900"
            />
          </div>
        </div>
      </div>
      <div className="order-3 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-16 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="divide-border flex min-w-0 flex-col divide-y">
          {(property.bedrooms !== undefined ||
            property.bathrooms !== undefined ||
            measurement) && (
            <section className="pb-7">
              <h2 className="text-xl font-semibold tracking-tight">
                <UiText text="A closer look at this space" />
              </h2>
              <div className="text-muted-foreground mt-5 flex flex-wrap gap-x-8 gap-y-4 text-sm">
                {property.bedrooms !== undefined && (
                  <span className="flex items-center gap-2">
                    <Bed className="size-5" strokeWidth={1.6} aria-hidden />
                    {property.bedrooms}
                    <UiText text=" Bedrooms" />
                  </span>
                )}
                {property.bathrooms !== undefined && (
                  <span className="flex items-center gap-2">
                    <Bath className="size-5" strokeWidth={1.6} aria-hidden />
                    {property.bathrooms}
                    <UiText text=" Bathrooms" />
                  </span>
                )}
                {measurement && (
                  <span className="flex items-center gap-2">
                    <Ruler className="size-5" strokeWidth={1.6} aria-hidden />
                    {measurement.value} m²
                  </span>
                )}
              </div>
            </section>
          )}
          <section className="py-8">
            <h2 className="mb-4 text-xl font-semibold tracking-tight">
              <UiText text="Description" />
            </h2>
            <p className="text-muted-foreground text-[0.9375rem] leading-7 whitespace-pre-wrap">
              {property.description}
            </p>
            {property.feesDescription && (
              <div className="bg-muted/60 mt-5 rounded-2xl p-5 text-sm leading-relaxed">
                <p className="mb-2 font-semibold">
                  <UiText text="Fees and terms:" />
                </p>
                <p className="text-muted-foreground">
                  {property.feesDescription}
                </p>
              </div>
            )}
          </section>
          {property.amenities.length > 0 && (
            <section className="py-8">
              <h2 className="mb-5 text-xl font-semibold tracking-tight">
                <UiText text="Amenities" />
              </h2>
              <PropertyAmenities amenities={property.amenities} />
            </section>
          )}
          <PropertySpecifications
            details={property.details}
            category={property.category}
            listingType={property.listingType}
          />
          <section id="property-location" className="scroll-mt-28 py-8">
            <h2 className="mb-5 text-xl font-semibold tracking-tight">
              <UiText text="Location" />
            </h2>
            <PropertyLocation property={property} />
          </section>
          <section className="py-8">
            <ViewingRequestForm propertyId={property.id} />
          </section>
          <div className="py-7">
            <ReportIssue targetId={property.id} targetType="PROPERTY" />
          </div>
        </div>
        <aside
          id="property-contact"
          className="scroll-mt-28 lg:sticky lg:top-28"
        >
          <div className="border-border bg-card flex flex-col gap-6 rounded-3xl border p-6 shadow-[0_12px_40px_-16px_rgba(0,0,0,0.2)] sm:p-7">
            <div>
              <p className="text-muted-foreground mb-2 text-xs font-medium">
                {ui(
                  property.listingType === "SALE"
                    ? "Asking price"
                    : "Rental price",
                )}
              </p>
              <p className="flex flex-wrap items-baseline gap-x-2 text-3xl font-semibold tracking-[-0.05em] [overflow-wrap:anywhere]">
                {price}
                {property.listingType === "RENT" && (
                  <span className="text-muted-foreground text-sm font-normal tracking-normal">
                    {property.rentPeriod
                      ? ui("/ {{period}}", { period: ui(property.rentPeriod) })
                      : ui("Rental period not provided")}
                  </span>
                )}
              </p>
            </div>
            <div className="border-border border-t pt-5">
              <h2 className="mb-4 text-base font-semibold">
                <UiText text="Contact" />
              </h2>
              <DeveloperInfoCard developer={property.developer} />
            </div>
            {isFeatureEnabled("WHATSAPP_CONTACT") && (
              <WhatsAppCTA
                endpoint={"/properties/" + property.id + "/whatsapp-link"}
                message={buildWhatsAppMessage(property)}
              />
            )}
            <p className="text-muted-foreground text-center text-xs leading-relaxed">
              <UiText text="Contact the provider to confirm availability, pricing and terms." />
            </p>
          </div>
          <div className="text-muted-foreground flex items-start gap-3 px-3 pt-5 text-xs leading-relaxed">
            <ShieldCheck
              className="size-5 shrink-0"
              strokeWidth={1.6}
              aria-hidden
            />
            <span>
              <UiText text="Take time to inspect the property and verify all details before making a commitment." />
            </span>
          </div>
        </aside>
      </div>
      {related.length > 0 && (
        <section className="border-border order-4 border-t py-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-section-title">
              <UiText text="Similar properties" />
            </h2>
            <Link
              href={"/properties?category=" + property.category}
              className="hover:bg-muted inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold"
            >
              <UiText text="Explore more" />
              <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {related.map((item) => (
              <PropertyCard
                key={item.id}
                property={item}
                reason={item.reason}
                matchTags={item.tags}
              />
            ))}
          </div>
        </section>
      )}
      <div className="border-border bg-background fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{price}</p>
          <p className="text-muted-foreground text-[0.6875rem]">
            {ui(property.listingType === "SALE" ? "For Sale" : "For Rent")}
          </p>
        </div>
        <a
          href={ROUTES.DEVELOPER_CONTACT(property.developer.slug)}
          className="bg-primary text-primary-foreground flex min-h-12 shrink-0 items-center justify-center rounded-xl px-6 text-sm font-semibold"
        >
          <UiText text="Get in touch" />
        </a>
      </div>
    </div>
  );
}
