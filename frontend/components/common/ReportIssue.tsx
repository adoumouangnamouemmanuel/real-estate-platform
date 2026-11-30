"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";
export function ReportIssue({
  targetId,
  targetType,
}: {
  targetId: string;
  targetType: "PROPERTY" | "PROPERTY_DEVELOPER";
}) {
  const [open, setOpen] = useState(false),
    [pending, setPending] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState<string | null>(null);
  if (sent)
    return <p role="status">Your report was received by Lumavok for review.</p>;
  return (
    <div>
      <Button
        variant="outline"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        Report a problem
      </Button>
      {open && (
        <form
          method="post"
          className="mt-3 flex flex-col gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setPending(true);
            setError(null);
            try {
              await api.post("/reports", {
                targetId,
                targetType,
                reason: data.get("reason"),
                description: data.get("description"),
              });
              setSent(true);
            } catch (e) {
              setError(getErrorMessage(e));
            } finally {
              setPending(false);
            }
          }}
        >
          <label>
            Reason
            <input
              name="reason"
              required
              minLength={5}
              maxLength={100}
              className="border-input block rounded border p-2"
            />
          </label>
          <label>
            Details
            <textarea
              name="description"
              maxLength={2000}
              className="border-input block w-full rounded border p-2"
            />
          </label>
          <p className="text-muted-foreground text-sm">
            Do not include passwords, identity documents, or payment details.
          </p>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={pending}>
            {pending ? "Submitting…" : "Submit report"}
          </Button>
        </form>
      )}
    </div>
  );
}
