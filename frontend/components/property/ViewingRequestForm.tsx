"use client";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import { platformService } from "@/services/platform.service";
export function ViewingRequestForm({ propertyId }: { propertyId: string }) {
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
    return <p role="status">Checking viewing availability…</p>;
  if (capabilities.isError)
    return (
      <p role="alert">
        Could not check viewing availability.{" "}
        <Button onClick={() => void capabilities.refetch()}>Retry</Button>
      </p>
    );
  if (!capabilities.data.viewingRequests)
    return (
      <p>
        Viewing requests are temporarily unavailable. Use an available provider
        contact option.
      </p>
    );
  if (state === "sent")
    return (
      <p role="status">
        Viewing requested. Check your email for acknowledgment and a private
        management link. The provider must still confirm the visit.
      </p>
    );
  return (
    <form
      method="post"
      className="flex flex-col gap-3"
      onChange={() => {
        key.current = null;
      }}
      onSubmit={async (event) => {
        event.preventDefault();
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
      <h3 className="font-semibold">Request a viewing</h3>
      <label>
        Your name
        <Input name="clientName" required maxLength={100} autoComplete="name" />
      </label>
      <label>
        Email
        <Input name="clientEmail" type="email" required autoComplete="email" />
      </label>
      <label>
        Preferred date and time
        <Input name="scheduledFor" type="datetime-local" required />
      </label>
      <p className="text-muted-foreground text-sm">
        Choose a time in your device&apos;s local time zone. A request does not
        reserve a time slot.
      </p>
      <label className="text-sm">
        <input name="consent" type="checkbox" required /> I agree that Lumavok
        may use these details to manage this viewing.
      </label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={state === "pending"}>
        {state === "pending" ? "Sending request…" : "Request viewing"}
      </Button>
    </form>
  );
}
