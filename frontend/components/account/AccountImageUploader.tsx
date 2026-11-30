"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Camera, Building2, UserRound, Upload } from "lucide-react";
import { useUi } from "@/components/common/UiText";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  accountService,
  type AccountProfile,
} from "@/services/account.service";
import { getErrorMessage } from "@/lib/errors";
import {
  prepareProfileImage,
  type ProfileImageKind,
} from "@/lib/profile-image";

export function AccountImageUploader({
  kind,
  url,
  disabled,
  onSaved,
  onBusy,
}: {
  kind: ProfileImageKind;
  url?: string;
  disabled: boolean;
  onSaved: (profile: AccountProfile) => void;
  onBusy: (busy: boolean) => void;
}) {
  const ui = useUi(),
    input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null),
    [zoom, setZoom] = useState(1),
    [x, setX] = useState(50),
    [y, setY] = useState(50),
    [progress, setProgress] = useState<number | null>(null),
    [removing, setRemoving] = useState(false);
  const label = kind === "avatar" ? "Profile photo" : "Company logo";
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const mutation = useMutation({
    mutationFn: async (remove: boolean) => {
      onBusy(true);
      setProgress(null);
      if (remove) return accountService.removeImage(kind);
      if (!file) throw new Error("Choose an image first.");
      const prepared = await prepareProfileImage(file, kind, zoom, x, y);
      return accountService.uploadImage(kind, prepared, setProgress);
    },
    onSuccess: (profile) => {
      onSaved(profile);
      setFile(null);
      setPreview(null);
      setRemoving(false);
      setError(null);
    },
    onError: (failure) => setError(getErrorMessage(failure)),
    onSettled: () => onBusy(false),
  });
  const Icon = kind === "avatar" ? UserRound : Building2;
  return (
    <section
      aria-label={ui(label)}
      className="border-border bg-card flex min-w-0 flex-col gap-4 rounded-3xl border p-5"
    >
      <div className="flex items-center gap-4">
        <div
          className={`bg-muted relative flex size-20 shrink-0 items-center justify-center overflow-hidden ${kind === "avatar" ? "rounded-full" : "rounded-2xl"}`}
        >
          {url ? (
            <Image
              src={url}
              alt={ui(label)}
              fill
              sizes="80px"
              className={
                kind === "avatar"
                  ? "object-cover"
                  : "bg-white object-contain p-2"
              }
            />
          ) : (
            <Icon className="text-primary size-8" aria-hidden />
          )}
        </div>
        <div>
          <h2 className="font-semibold">{ui(label)}</h2>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {ui(
              kind === "avatar"
                ? "A personal photo for your account."
                : "Your business identity on listings and public profiles.",
            )}
          </p>
        </div>
      </div>
      <input
        ref={input}
        tabIndex={-1}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={ui(label)}
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          event.target.value = "";
          if (!chosen) return;
          if (
            !["image/jpeg", "image/png", "image/webp"].includes(chosen.type) ||
            chosen.size > 20 * 1024 * 1024
          ) {
            setError(ui("Choose a JPEG, PNG or WebP image up to 20 MB."));
            return;
          }
          setError(null);
          setZoom(1);
          setX(50);
          setY(50);
          setFile(chosen);
          setPreview(URL.createObjectURL(chosen));
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || mutation.isPending}
          onClick={() => input.current?.click()}
        >
          <Camera aria-hidden />
          {ui(url ? "Change image" : "Add image")}
        </Button>
        {url && (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled || mutation.isPending}
            onClick={() => {
              setError(null);
              setRemoving(true);
            }}
          >
            {ui("Remove image")}
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        {ui("JPEG, PNG or WebP. Images are resized before upload.")}
      </p>
      {disabled && (
        <p className="text-muted-foreground text-xs">
          {ui("Save or discard your edits before changing images.")}
        </p>
      )}
      {error && !file && !removing && (
        <p role="alert" className="text-destructive text-sm">
          {ui(error)}
        </p>
      )}
      <Dialog
        open={!!file || removing}
        onOpenChange={(open) => {
          if (!open && !mutation.isPending) {
            setFile(null);
            setPreview(null);
            setRemoving(false);
            setError(null);
          }
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{ui(removing ? "Remove image?" : label)}</DialogTitle>
            <DialogDescription>
              {ui(
                removing
                  ? "Your initials will be shown instead. You can add another image later."
                  : kind === "avatar"
                    ? "Position your photo, then upload. Changes are saved immediately."
                    : "Your full logo is kept inside the frame. Changes are saved immediately.",
              )}
            </DialogDescription>
          </DialogHeader>
          {!removing && preview && (
            <>
              <div
                className={`bg-muted relative mx-auto size-56 max-w-full overflow-hidden ${kind === "avatar" ? "rounded-full" : "rounded-2xl"}`}
              >
                <Image
                  unoptimized
                  src={preview}
                  alt={ui("Image preview")}
                  fill
                  sizes="224px"
                  className={
                    kind === "avatar" ? "object-cover" : "object-contain p-3"
                  }
                  style={
                    kind === "avatar"
                      ? {
                          transform: `scale(${zoom})`,
                          objectPosition: `${x}% ${y}%`,
                          transformOrigin: `${x}% ${y}%`,
                        }
                      : undefined
                  }
                />
              </div>
              {kind === "avatar" && (
                <div className="grid gap-2">
                  {[
                    {
                      label: "Zoom",
                      value: zoom,
                      change: setZoom,
                      min: 1,
                      max: 3,
                      step: 0.05,
                    },
                    {
                      label: "Horizontal position",
                      value: x,
                      change: setX,
                      min: 0,
                      max: 100,
                      step: 1,
                    },
                    {
                      label: "Vertical position",
                      value: y,
                      change: setY,
                      min: 0,
                      max: 100,
                      step: 1,
                    },
                  ].map((slider) => (
                    <label key={slider.label} className="text-sm">
                      {ui(slider.label)}
                      <input
                        className="accent-primary block min-h-11 w-full"
                        type="range"
                        min={slider.min}
                        max={slider.max}
                        step={slider.step}
                        value={slider.value}
                        disabled={mutation.isPending}
                        onChange={(event) =>
                          slider.change(Number(event.target.value))
                        }
                      />
                    </label>
                  ))}
                </div>
              )}
            </>
          )}
          {mutation.isPending && (
            <p role="status" className="text-muted-foreground text-sm">
              {ui(
                progress === null
                  ? "Preparing image…"
                  : progress < 100
                    ? "Uploading image…"
                    : "Saving image…",
              )}
              {progress !== null && (
                <progress
                  aria-label={ui("Upload progress")}
                  className="mt-2 w-full"
                  value={progress}
                  max={100}
                />
              )}
            </p>
          )}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {ui(error)}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => {
                setFile(null);
                setPreview(null);
                setRemoving(false);
                setError(null);
              }}
            >
              {ui("Cancel")}
            </Button>
            <Button
              type="button"
              variant={removing ? "destructive" : "default"}
              disabled={mutation.isPending || (!removing && !preview)}
              onClick={() => mutation.mutate(removing)}
            >
              <Upload aria-hidden />
              {ui(removing ? "Remove image" : "Upload image")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
