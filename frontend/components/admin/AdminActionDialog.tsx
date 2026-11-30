"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
import { getErrorMessage } from "@/lib/errors";
import { adminService, type AdminAction } from "@/services/admin.service";

export function actionTitle(action: AdminAction): string {
  if (action.kind === "verification")
    return action.isVerified ? "Record verification" : "Remove verification";
  if (action.kind === "provider")
    return action.approvalStatus === "APPROVED"
      ? "Approve provider"
      : action.approvalStatus === "SUSPENDED"
        ? "Suspend provider"
        : "Return provider to review";
  if (action.kind === "listing")
    return action.status === "SUSPENDED"
      ? "Withdraw listing"
      : "Return listing to draft";
  return action.status === "RESOLVED"
    ? "Resolve report"
    : action.status === "DISMISSED"
      ? "Dismiss report"
      : "Review report";
}
export function AdminActionDialog({
  action,
  onClose,
}: {
  action: AdminAction;
  onClose: () => void;
}) {
  const ui = useUi(),
    cache = useQueryClient();
  const [reason, setReason] = useState("");
  const review = useMutation({
    mutationFn: () => adminService.review(action, reason),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin"] });
      toast.success(ui("Decision recorded."));
      onClose();
    },
  });
  const destructive =
    (action.kind === "provider" && action.approvalStatus === "SUSPENDED") ||
    (action.kind === "listing" && action.status === "SUSPENDED");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !review.isPending) onClose();
      }}
    >
      <DialogContent
        className="sm:max-w-lg"
        showCloseButton={!review.isPending}
      >
        <DialogHeader>
          <div
            className={`mb-2 flex size-11 items-center justify-center rounded-xl ${destructive ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}
          >
            {destructive ? (
              <AlertTriangle className="size-5" />
            ) : (
              <ShieldCheck className="size-5" />
            )}
          </div>
          <DialogTitle>{ui(actionTitle(action))}</DialogTitle>
          <DialogDescription>{action.name}</DialogDescription>
        </DialogHeader>
        <p className="text-muted-foreground text-sm">
          {ui(
            action.kind === "verification"
              ? "Record a private evidence reference before changing verification. A badge does not establish property ownership."
              : destructive
                ? "This changes availability immediately. Suspending a provider also revokes their sessions."
                : "Your decision and reason will be recorded in the audit history.",
          )}
        </p>
        <label
          htmlFor="admin-review-reason"
          className="flex flex-col gap-2 text-sm font-medium"
        >
          {ui("Decision reason")}
          <textarea
            id="admin-review-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            minLength={5}
            maxLength={1000}
            disabled={review.isPending}
            className="border-input bg-background focus-visible:ring-ring min-h-28 rounded-lg border p-3 font-normal outline-none focus-visible:ring-2"
            placeholder={ui(
              "Explain the decision without including sensitive documents.",
            )}
            aria-describedby="admin-reason-hint"
          />
        </label>
        <p id="admin-reason-hint" className="text-muted-foreground text-xs">
          {ui(
            "Use between 5 and 1,000 characters. Do not include passwords or identity documents.",
          )}
        </p>
        {review.isError && (
          <p
            role="alert"
            className="text-destructive rounded-lg border border-current/20 p-3 text-sm"
          >
            {ui(getErrorMessage(review.error))}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="outline"
            disabled={review.isPending}
            onClick={onClose}
          >
            {ui("Cancel")}
          </Button>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={review.isPending || reason.trim().length < 5}
            onClick={() => review.mutate()}
          >
            <CheckCircle2 className="size-4" />
            {ui(review.isPending ? "Saving decision…" : "Confirm decision")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
