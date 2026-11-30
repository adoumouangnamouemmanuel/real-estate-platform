"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { useAuthStore } from "@/store/authStore";
import { Heart, Info } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { AnimatedNumber } from "@/components/motion";
import { PropertyGrid } from "@/components/property/PropertyGrid";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ROUTES } from "@/constants/routes";
import { useSavedProperties } from "@/hooks/useProperties";

/**
 * Saved Properties. No new favourites system: `useSavedProperties` composes the
 * existing `favoriteService` (which ids this browser has saved) with the
 * existing catalogue, and every card is the same `PropertyCard`, so its
 * `FavoriteButton` removes a property from here through exactly the same
 * optimistic mutation that added it — a card unsaved here leaves the list
 * immediately, with no second code path.
 *
 * Saved properties are account-backed; anonymous visitors receive a sign-in
 * path that returns to their shortlist after authentication.
 */
export function SavedPropertiesView() {
  const ui = useUi();
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const bootstrapping = useAuthStore((state) => state.isBootstrapping);
  const { properties, savedCount, isLoading, isError, error } =
    useSavedProperties();

  if (bootstrapping && !authenticated)
    return (
      <div
        className="container-page py-10"
        aria-busy="true"
        aria-label={ui("Loading your saved properties")}
      >
        <Skeleton className="mb-8 h-12 w-64 max-w-full rounded-2xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  if (!authenticated)
    return (
      <div className="flex flex-1 flex-col">
        <PageHeader
          eyebrow="Your shortlist"
          title="Saved Properties"
          lede="Keep the places you love, all in one place."
        />
        <div className="container-page py-10">
          <div className="border-border bg-card mx-auto flex max-w-lg flex-col items-center gap-5 rounded-[2rem] border px-6 py-12 text-center sm:px-10">
            <span className="bg-primary/8 text-primary flex size-20 items-center justify-center rounded-3xl">
              <Heart className="size-9" aria-hidden />
            </span>
            <h2 className="text-2xl font-semibold tracking-tight">
              <UiText text="A little inspiration. A place to keep it." />
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              <UiText text="Sign in to save properties to your account." />
            </p>
            <Link
              href="/login?redirect=%2Fsaved"
              className={buttonVariants({ size: "lg", className: "w-full" })}
            >
              <UiText text="Sign in" />
            </Link>
            <Link
              href={ROUTES.PROPERTIES}
              className="min-h-11 text-sm font-semibold underline underline-offset-4"
            >
              <UiText text="Keep exploring" />
            </Link>
          </div>
        </div>
      </div>
    );
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow={ui("Your shortlist")}
        title={ui("Saved Properties")}
        lede={ui("Keep the places you love, all in one place.")}
        action={
          <Link
            href={ROUTES.PROPERTIES}
            className={buttonVariants({ variant: "outline", size: "lg" })}
          >
            <UiText text="Explore more properties" />
          </Link>
        }
        meta={
          <p
            className="text-muted-foreground text-sm"
            aria-live="polite"
            aria-atomic="true"
          >
            {isLoading ? (
              ui("Loading your saved properties")
            ) : (
              <>
                <AnimatedNumber value={savedCount} />
                {savedCount === 1
                  ? ui(" property saved")
                  : ui(" properties saved")}
              </>
            )}
          </p>
        }
      />

      <div className="container-page page-section flex flex-col gap-6">
        {savedCount > 0 && (
          <p className="text-muted-foreground border-border flex items-start gap-2 border-l-2 py-1 pl-3 text-sm">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <UiText
                text={
                  "Saved properties are linked to your account and available when you sign in."
                }
              />
            </span>
          </p>
        )}

        {!isLoading && !isError && savedCount === 0 ? (
          <div className="border-border bg-card rounded-[2rem] border px-5 py-10">
            <EmptyState
              icon={Heart}
              title={ui("Nothing saved yet")}
              description={ui(
                "Use the heart on any listing to keep it here while you compare.",
              )}
              action={
                <Link
                  href={ROUTES.PROPERTIES}
                  className={buttonVariants({ className: "mt-2 gap-2" })}
                >
                  <Heart className="size-4" aria-hidden />
                  <UiText text={"Browse properties"} />
                </Link>
              }
            />
          </div>
        ) : (
          <PropertyGrid
            properties={properties}
            isLoading={isLoading}
            isError={isError}
            error={error}
            skeletonCount={Math.min(Math.max(savedCount, 1), 8)}
            emptyDescription="The properties you saved are no longer listed."
          />
        )}
      </div>
    </div>
  );
}
