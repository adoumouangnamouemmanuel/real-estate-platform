"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { useState } from "react";
import { getFormValidationMessage } from "@/lib/validation/form";
import { useSearchParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
const response = z.object({
  success: z.literal(true),
  data: z.object({
    propertyTitle: z.string(),
    scheduledFor: z.string(),
    status: z.string(),
  }),
});
export function ViewingManagement() {
  const ui = useUi();
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null,
  );
  const token = useSearchParams().get("token") ?? "",
    valid = /^[a-f0-9]{64}$/.test(token),
    cache = useQueryClient(),
    queryKey = ["managed-viewing", token];
  const viewing = useQuery({
    queryKey,
    enabled: valid,
    queryFn: async () =>
      response.parse((await api.get(`/viewings/manage/${token}`)).data).data,
    retry: false,
    gcTime: 0,
  });
  const update = useMutation({
    mutationFn: async (
      body: { status: "CANCELLED" } | { scheduledFor: string },
    ) => api.patch(`/viewings/manage/${token}`, body),
    onSuccess: () => cache.invalidateQueries({ queryKey }),
  });
  if (!valid)
    return (
      <p role="alert">
        <UiText text={"This viewing link is invalid."} />
      </p>
    );
  if (viewing.isPending)
    return (
      <p role="status">
        <UiText text={"Loading viewing…"} />
      </p>
    );
  if (viewing.isError)
    return (
      <div role="alert">
        {ui(getErrorMessage(viewing.error))}{" "}
        <Button onClick={() => void viewing.refetch()}>
          <UiText text={"Retry"} />
        </Button>
      </div>
    );
  const terminal = ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(
    viewing.data.status,
  );
  return (
    <section className="container-page flex max-w-xl flex-col gap-4 py-8">
      <h1 className="text-page-title">
        <UiText text={"Manage your viewing"} />
      </h1>
      <p>{viewing.data.propertyTitle}</p>
      <p>
        {new Date(viewing.data.scheduledFor).toLocaleString(ui.locale)}
        <UiText text={" (your device time zone)"} />
      </p>
      <p role="status">
        <UiText text={"Status: "} />
        {ui(viewing.data.status)}
      </p>
      {update.isError && (
        <p role="alert">{ui(getErrorMessage(update.error))}</p>
      )}
      {!terminal && (
        <>
          <Button
            disabled={update.isPending}
            onClick={() => {
              if (window.confirm(ui("Cancel this viewing request?")))
                update.mutate({ status: "CANCELLED" });
            }}
          >
            <UiText text={"Cancel viewing"} />
          </Button>
          <form
            method="post"
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const message = getFormValidationMessage(event.currentTarget);
              setValidationMessage(message);
              if (message) return;
              const time = new FormData(event.currentTarget).get("time");
              const date = new Date(String(time));
              if (Number.isFinite(date.getTime()))
                update.mutate({ scheduledFor: date.toISOString() });
            }}
          >
            <label>
              <UiText text={"New preferred time"} />
              <input
                className="border-input block rounded border p-2"
                type="datetime-local"
                name="time"
                required
              />
            </label>
            {validationMessage && <p role="alert">{ui(validationMessage)}</p>}
            <Button disabled={update.isPending}>
              <UiText text={"Request reschedule"} />
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
