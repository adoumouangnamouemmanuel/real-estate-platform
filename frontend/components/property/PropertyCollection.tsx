"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useUi } from "@/components/common/UiText";
import { PropertyCard } from "./PropertyCard";
import type { Property } from "@/types";

export function PropertyCollection({
  title,
  properties,
  href,
  priority = false,
}: {
  title: string;
  properties: Property[];
  href: string;
  priority?: boolean;
}) {
  const ui = useUi(),
    track = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ previous: false, next: false });
  useEffect(() => {
    const node = track.current;
    if (!node) return;
    const measure = () =>
      setPosition({
        previous: node.scrollLeft > 2,
        next: node.scrollLeft + node.clientWidth < node.scrollWidth - 2,
      });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    node.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", measure);
    };
  }, [properties.length]);
  function scroll(direction: number) {
    const node = track.current;
    if (!node) return;
    node.scrollBy({
      left: direction * node.clientWidth * 0.9,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  if (!properties.length) return null;
  return (
    <section className="property-collection min-w-0" aria-label={ui(title)}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-4">
        <Link
          href={href}
          className="group focus-visible:ring-ring/50 flex min-w-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-3"
        >
          <h2 className="text-[1.125rem] leading-tight font-semibold tracking-[-0.035em] sm:text-[1.3125rem]">
            {ui(title)}
          </h2>
          <span className="bg-muted group-hover:bg-muted/70 flex size-7 shrink-0 items-center justify-center rounded-full">
            <ArrowRight className="size-4" aria-hidden />
          </span>
        </Link>
        <div className="hidden shrink-0 gap-2 lg:flex">
          {[
            {
              direction: -1,
              icon: ChevronLeft,
              disabled: !position.previous,
              label: "Previous properties in {{collection}}",
            },
            {
              direction: 1,
              icon: ChevronRight,
              disabled: !position.next,
              label: "Next properties in {{collection}}",
            },
          ].map(({ direction, icon: Icon, disabled, label }) => (
            <button
              key={direction}
              type="button"
              disabled={disabled}
              onClick={() => scroll(direction)}
              aria-label={ui(label, { collection: ui(title) })}
              className="bg-muted hover:bg-muted/70 focus-visible:ring-ring/50 flex size-8 items-center justify-center rounded-full outline-none focus-visible:ring-3 disabled:opacity-30"
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      </div>
      <div
        ref={track}
        tabIndex={0}
        role="region"
        aria-label={ui("Properties in {{collection}}", {
          collection: ui(title),
        })}
        className="property-collection-track focus-visible:ring-ring/50 rounded-2xl outline-none focus-visible:ring-3"
      >
        {properties.map((property, index) => (
          <div key={property.id} className="min-w-0 snap-start">
            <PropertyCard
              property={property}
              variant="compact"
              priority={priority && index < 2}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
