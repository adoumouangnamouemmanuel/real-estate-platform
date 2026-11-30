"use client";
import { useUi } from "@/components/common/UiText";

import { Heart } from "lucide-react";
import { motion } from "framer-motion";
import { toast } from "sonner";
import Link from "next/link";

import { useIsFavorited, useToggleFavorite } from "@/hooks/useFavorites";
import { useAuthStore } from "@/store/authStore";
import { cn } from "@/lib/utils";

const MotionHeart = motion.create(Heart);

interface FavoriteButtonProps {
  propertyId: string;
  propertyTitle: string;
  /** "sm" sits on top of a card's image; "lg" sits inline on the detail page next to Share/Contact. */
  size?: "sm" | "lg";
  className?: string;
  appearance?: "surface" | "overlay";
}

/**
 * Deliberately not nested inside PropertyCard's <Link> — a <button> inside an
 * <a> is invalid HTML and would make the favorite action unreachable as its
 * own accessible control. Rendered as the Link's sibling instead, positioned
 * on top of it (see PropertyCard) — reused as-is on the detail page where
 * there's no surrounding link to conflict with.
 */
export function FavoriteButton({
  propertyId,
  propertyTitle,
  size = "sm",
  className,
  appearance = "surface",
}: FavoriteButtonProps) {
  const ui = useUi();
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const isFavorited = useIsFavorited(propertyId);
  const toggle = useToggleFavorite();
  if (!authenticated)
    return (
      <Link
        href="/login"
        aria-label={ui("Sign in to save {{propertyTitle}}", {
          propertyTitle: propertyTitle,
        })}
        className={cn(
          "bg-background/90 focus-visible:ring-ring inline-flex size-11 items-center justify-center rounded-full focus-visible:ring-3",
          size === "lg" && "size-11 border",
          appearance === "overlay" && "bg-transparent",
          className,
        )}
      >
        <Heart
          aria-hidden
          className={cn(
            "size-4.5",
            appearance === "overlay" &&
              "size-6 fill-black/50 text-white drop-shadow-sm",
          )}
        />
      </Link>
    );

  return (
    <button
      type="button"
      disabled={toggle.isPending}
      aria-pressed={isFavorited}
      aria-label={
        isFavorited
          ? ui("Remove {{propertyTitle}} from saved properties", {
              propertyTitle: propertyTitle,
            })
          : ui("Save {{propertyTitle}}", { propertyTitle: propertyTitle })
      }
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggle.mutate(propertyId, {
          onError: () =>
            toast.error(
              ui("Could not update saved properties. Please try again."),
            ),
        });
      }}
      className={cn(
        "focus-visible:ring-ring inline-flex items-center justify-center rounded-full transition-transform duration-150 focus-visible:ring-3 focus-visible:outline-none active:scale-90",
        size === "sm"
          ? "bg-background/90 size-11 shadow-sm backdrop-blur-sm hover:scale-105"
          : "border-border hover:bg-muted size-11 border",
        appearance === "overlay" &&
          "bg-transparent shadow-none backdrop-blur-none",
        className,
      )}
    >
      <MotionHeart
        aria-hidden
        initial={false}
        animate={{ scale: isFavorited ? [1, 1.35, 1] : 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className={cn(
          "transition-colors duration-200",
          size === "sm" ? "size-4.5" : "size-5",
          isFavorited ? "fill-brand-gold text-brand-gold" : "text-foreground",
          appearance === "overlay" &&
            cn(
              "size-6 drop-shadow-sm",
              isFavorited
                ? "fill-primary text-white"
                : "fill-black/50 text-white",
            ),
        )}
      />
    </button>
  );
}
