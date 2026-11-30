"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Grid2X2,
  Info,
} from "lucide-react";
import { useUi } from "@/components/common/UiText";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { hasDemoPhotos } from "@/lib/demoImagery";
import { cn } from "@/lib/utils";
import type { PropertyMedia } from "@/types";

export function PropertyMediaGallery({
  media,
  title,
}: {
  media: PropertyMedia[];
  title: string;
}) {
  const ui = useUi(),
    [activeIndex, setActiveIndex] = useState(0),
    [open, setOpen] = useState(false),
    touchStart = useRef<number | null>(null);
  if (!media.length)
    return (
      <div className="bg-muted text-muted-foreground flex aspect-[2/1] flex-col items-center justify-center gap-3 rounded-3xl">
        <Building2 className="size-10" aria-hidden />
        <p>{ui("No photos for this listing yet")}</p>
      </div>
    );
  const index = Math.min(activeIndex, media.length - 1),
    active = media[index];
  const others = media
    .map((photo, index) => ({ photo, index }))
    .filter((item) => item.index !== index)
    .slice(0, 4);
  function move(direction: number) {
    setActiveIndex((index + direction + media.length) % media.length);
  }
  function label(position: number) {
    return ui("{{title}} — photo {{value1}} of {{value2}}", {
      title,
      value1: position + 1,
      value2: media.length,
    });
  }
  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "bg-muted relative grid h-[92vw] max-h-[520px] grid-cols-1 gap-2 overflow-hidden md:h-[400px] md:rounded-2xl lg:h-[460px]",
          others.length > 0 && "md:grid-cols-[3fr_2fr]",
        )}
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current === null) return;
          const delta =
            (event.changedTouches[0]?.clientX ?? touchStart.current) -
            touchStart.current;
          touchStart.current = null;
          if (Math.abs(delta) > 50) move(delta < 0 ? 1 : -1);
        }}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={ui("Open photo {{count}}", { count: index + 1 })}
          className="focus-visible:ring-ring relative min-h-0 overflow-hidden outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-inset"
        >
          <Image
            key={active.publicId}
            src={active.url}
            alt={label(index)}
            fill
            sizes="(min-width: 768px) 58vw, 100vw"
            className="object-cover"
            priority
          />
        </button>
        {others.length > 0 && (
          <div
            className={cn(
              "hidden min-h-0 gap-2 md:grid",
              others.length > 2
                ? "grid-cols-2 grid-rows-2"
                : others.length === 2
                  ? "grid-rows-2"
                  : "grid-cols-1",
            )}
          >
            {others.map(({ photo, index: position }) => (
              <button
                key={photo.publicId}
                type="button"
                aria-label={ui("Open photo {{count}}", { count: position + 1 })}
                onClick={() => {
                  setActiveIndex(position);
                  setOpen(true);
                }}
                className="focus-visible:ring-ring relative min-h-0 overflow-hidden outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-inset"
              >
                <Image
                  src={photo.url}
                  alt={label(position)}
                  fill
                  sizes="22vw"
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={ui("Show all photos")}
          className="absolute right-5 bottom-9 flex min-h-8 items-center gap-2 rounded-md bg-black/60 px-3 text-xs font-semibold text-white md:bottom-4 md:min-h-10 md:rounded-lg md:border md:border-black/10 md:bg-white md:px-4 md:text-neutral-900"
        >
          <Grid2X2 className="hidden size-4 md:block" aria-hidden />
          <span className="hidden md:inline">{ui("Show all photos")}</span>
          <span className="md:hidden">
            {index + 1} / {media.length}
          </span>
          <span className="hidden text-neutral-500 md:inline">
            ({media.length})
          </span>
        </button>
      </div>
      {hasDemoPhotos(media) && (
        <p className="text-muted-foreground hidden items-start gap-2 text-xs leading-relaxed md:flex">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {ui(
            "Illustrative demo photos — these do not show the listed property.",
          )}
        </p>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[95dvh] gap-3 overflow-y-auto rounded-2xl p-5 sm:max-w-[min(1200px,95vw)]"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight") {
              event.preventDefault();
              move(1);
            }
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              move(-1);
            }
          }}
        >
          <DialogHeader className="pr-10">
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>
              {ui("Photo {{value0}} of {{value1}}", {
                value0: index + 1,
                value1: media.length,
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="bg-muted relative h-[55dvh] min-h-52 overflow-hidden rounded-xl">
            <Image
              src={active.url}
              alt={label(index)}
              fill
              sizes="95vw"
              className="object-contain"
            />
            {media.length > 1 && (
              <div className="absolute inset-x-3 top-1/2 flex -translate-y-1/2 justify-between">
                {[
                  { direction: -1, label: "Previous photo", icon: ChevronLeft },
                  { direction: 1, label: "Next photo", icon: ChevronRight },
                ].map(({ direction, label, icon: Icon }) => (
                  <button
                    key={direction}
                    type="button"
                    aria-label={ui(label)}
                    onClick={() => move(direction)}
                    className="focus-visible:ring-ring flex size-11 items-center justify-center rounded-full border border-black/10 bg-white text-neutral-900 shadow-md outline-none focus-visible:ring-3"
                  >
                    <Icon className="size-5" />
                  </button>
                ))}
              </div>
            )}
          </div>
          {media.length > 1 && (
            <div
              role="group"
              aria-label={ui("Property photos")}
              className="flex gap-2 overflow-x-auto py-1"
            >
              {media.map((photo, position) => (
                <button
                  key={photo.publicId}
                  type="button"
                  aria-current={position === index ? "true" : undefined}
                  aria-label={ui("Photo {{value0}} of {{value1}}", {
                    value0: position + 1,
                    value1: media.length,
                  })}
                  onClick={() => setActiveIndex(position)}
                  className={cn(
                    "focus-visible:ring-ring/50 relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border-2 outline-none focus-visible:ring-3",
                    position === index
                      ? "border-primary"
                      : "border-transparent",
                  )}
                >
                  <Image
                    src={photo.url}
                    alt=""
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
