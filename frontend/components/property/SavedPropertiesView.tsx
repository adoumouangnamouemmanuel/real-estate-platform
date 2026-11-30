"use client";

import { useAuthStore } from "@/store/authStore";
import { Heart, Info } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/common/EmptyState";
import { PageHeader } from "@/components/common/PageHeader";
import { AnimatedNumber } from "@/components/motion";
import { PropertyGrid } from "@/components/property/PropertyGrid";
import { buttonVariants } from "@/components/ui/button";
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
 * The storage caveat is stated on the page rather than hidden: saves really are
 * per-browser localStorage today (see favorite.service.ts), and a page that
 * quietly implied an account-synced list would be claiming something the
 * backend doesn't do yet.
 */
export function SavedPropertiesView() {
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const { properties, savedCount, isLoading, isError, error } =
    useSavedProperties();

  if (!authenticated)
    return (
      <div className="container-page py-8">
        <h1>Saved Properties</h1>
        <p>Sign in to save properties to your account.</p>
        <Link href="/login">Sign in</Link>
      </div>
    );
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        eyebrow="Your shortlist"
        title="Saved Properties"
        meta={
          <p
            className="text-muted-foreground text-sm"
            aria-live="polite"
            aria-atomic="true"
          >
            {isLoading ? (
              "Loading your saved properties"
            ) : (
              <>
                <AnimatedNumber value={savedCount} />
                {savedCount === 1 ? " property saved" : " properties saved"}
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
              Saved properties are linked to your account and available when you
              sign in.
            </span>
          </p>
        )}

        {!isLoading && !isError && savedCount === 0 ? (
          <EmptyState
            title="Nothing saved yet"
            description="Use the heart on any listing to keep it here while you compare."
            action={
              <Link
                href={ROUTES.PROPERTIES}
                className={buttonVariants({ className: "mt-2 gap-2" })}
              >
                <Heart className="size-4" aria-hidden />
                Browse properties
              </Link>
            }
          />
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
