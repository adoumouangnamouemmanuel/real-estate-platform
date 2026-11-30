"use client";
import { getFormValidationMessage } from "@/lib/validation/form";
import { UiText, useUi } from "@/components/common/UiText";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { platformService } from "@/services/platform.service";
export function ViewingRequestForm({ propertyId }: { propertyId: string }) {
  const ui = useUi();
  const capabilities = useQuery({
    queryKey: ["platform-capabilities"],
    queryFn: platformService.getCapabilities,
    retry: false,
    staleTime: 60000,
  });
  const key = useRef<string | null>(null);
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  if (capabilities.isPending)
    return (
      <p role="status">
        <UiText text={"Checking viewing availability…"} />
      </p>
    );
  if (capabilities.isError)
    return (
      <p role="alert" className="text-destructive text-sm">
        <UiText text={"Could not check viewing availability."} />{" "}
        <Button onClick={() => void capabilities.refetch()}>
          <UiText text={"Retry"} />
        </Button>
      </p>
    );
  if (!capabilities.data.viewingRequests)
    return (
      <p>
        <UiText
          text={
            "Viewing requests are temporarily unavailable. Use an available provider contact option."
          }
        />
      </p>
    );
  if (state === "sent")
    return (
      <p role="status">
        <UiText
          text={
            "Viewing requested. Check your email for acknowledgment and a private management link. The provider must still confirm the visit."
          }
        />
      </p>
    );
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-5"
      onChange={() => {
        key.current = null;
      }}
      onSubmit={async (event) => {
        event.preventDefault();
        const validation = getFormValidationMessage(event.currentTarget);
        if (validation) {
          setError(validation);
          return;
        }
        const data = new FormData(event.currentTarget);
        setState("pending");
        setError(null);
        key.current ??= crypto.randomUUID();
        try {
          const date = new Date(String(data.get("scheduledFor")));
          if (!Number.isFinite(date.getTime()))
            throw new Error("Choose a valid viewing time.");
          await api.post(
            "/viewings",
            {
              propertyId,
              clientName: data.get("clientName"),
              clientEmail: data.get("clientEmail"),
              scheduledFor: date.toISOString(),
              consent: data.get("consent") === "on",
            },
            { headers: { "Idempotency-Key": key.current } },
          );
          setState("sent");
        } catch (e) {
          setError(getErrorMessage(e));
          setState("idle");
        }
      }}
    >
      <h3 className="text-xl font-semibold tracking-tight">
        <UiText text={"Request a viewing"} />
      </h3>
      <label className="flex flex-col gap-2 text-sm font-medium">
        <UiText text={"Your name"} />
        <Input name="clientName" required maxLength={100} autoComplete="name" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        <UiText text={"Email"} />
        <Input name="clientEmail" type="email" required autoComplete="email" />
      </label>
      <label className="flex flex-col gap-2 text-sm font-medium">
        <UiText text={"Preferred date and time"} />
        <Input name="scheduledFor" type="datetime-local" required />
      </label>
      <p className="text-muted-foreground text-sm">
        <UiText
          text={
            "Choose a time in your device's local time zone. A request does not reserve a time slot."
          }
        />
      </p>
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <input
          name="consent"
          type="checkbox"
          required
          className="accent-primary mt-1 size-4 shrink-0"
        />
        <UiText
          text={
            " I agree that Lumavok may use these details to manage this viewing."
          }
        />
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          <UiText text={error} />
        </p>
      )}
      <Button type="submit" disabled={state === "pending"}>
        {state === "pending" ? ui("Sending request…") : ui("Request viewing")}
      </Button>
    </form>
  );
}
