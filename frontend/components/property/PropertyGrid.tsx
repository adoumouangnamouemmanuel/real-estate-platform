import { UiText } from "@/components/common/UiText";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { MotionReveal, MotionRevealItem } from "@/components/motion";
import { PropertyCard } from "@/components/property/PropertyCard";
import { PropertyCardSkeleton } from "@/components/property/PropertyCardSkeleton";
import { getErrorMessage } from "@/lib/errors";
import type { Property } from "@/types";
import { Button } from "@/components/ui/button";

interface PropertyGridProps {
  properties: Property[];
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  skeletonCount?: number;
  emptyDescription?: string;
  onRetry?: () => void;
}

const GRID_CLASSNAME =
  "grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6";

/** The canonical loading/error/empty/grid composition for property lists — reused by search results too. */
export function PropertyGrid({
  properties,
  isLoading,
  isError,
  error,
  onRetry,
  skeletonCount = 8,
  emptyDescription = "Try adjusting your search or check back later.",
}: PropertyGridProps) {
  if (isError) {
    return (
      <ErrorState
        title="Couldn't load properties"
        description={getErrorMessage(error)}
        action={
          onRetry && (
            <Button onClick={onRetry}>
              <UiText text={"Retry"} />
            </Button>
          )
        }
      />
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-live="polite" className={GRID_CLASSNAME}>
        <span className="sr-only">
          <UiText text={"Loading properties…"} />
        </span>
        {Array.from({ length: skeletonCount }).map((_, index) => (
          <PropertyCardSkeleton key={index} aria-hidden />
        ))}
      </div>
    );
  }

  if (properties.length === 0) {
    return (
      <EmptyState title="No properties found" description={emptyDescription} />
    );
  }

  return (
    <MotionReveal
      key={properties.map((property) => property.id).join(",")}
      stagger
      className={GRID_CLASSNAME}
    >
      {properties.map((property) => (
        <MotionRevealItem key={property.id}>
          <PropertyCard property={property} />
        </MotionRevealItem>
      ))}
    </MotionReveal>
  );
}
