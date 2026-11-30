"use client";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, ShieldCheck } from "lucide-react";
import {
  adminService,
  type AdminInspection,
  type AdminAction,
} from "@/services/admin.service";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/common/UiText";
import { formatPrice } from "@/lib/formatters";
import { hasDemoPhotos } from "@/lib/demoImagery";
import { AdminFeedback, AdminStatus } from "./AdminShared";

export function AdminInspector({
  target,
  onClose,
  onAction,
}: {
  target: AdminInspection;
  onClose: () => void;
  onAction: (action: AdminAction) => void;
}) {
  const ui = useUi();
  const provider = useQuery({
    queryKey: ["admin", "provider", target.id],
    queryFn: () => adminService.provider(target.id),
    enabled: target.kind === "provider",
  });
  const listing = useQuery({
    queryKey: ["admin", "listing", target.id],
    queryFn: () => adminService.listing(target.id),
    enabled: target.kind === "listing",
  });
  const providerData = provider.data;
  const query = target.kind === "provider" ? provider : listing;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {ui(
              target.kind === "provider"
                ? "Provider inspection"
                : "Listing inspection",
            )}
          </DialogTitle>
          <DialogDescription>
            {ui(
              "Private administrative view. Drafts and pending applications remain private.",
            )}
          </DialogDescription>
        </DialogHeader>
        <AdminFeedback
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
        >
          {target.kind === "provider" && provider.data && (
            <div className="flex flex-col gap-5">
              <div>
                <h3 className="text-lg font-semibold">
                  {provider.data.businessName ||
                    provider.data.user.fullName ||
                    provider.data.user.email}
                </h3>
                <div className="mt-2">
                  <AdminStatus status={provider.data.approvalStatus} />
                </div>
              </div>
              <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                {[
                  ["Email", provider.data.user.email],
                  ["Name", provider.data.user.fullName],
                  ["City of operation", provider.data.city],
                  ["Phone", provider.data.phoneNumber],
                  ["WhatsApp", provider.data.whatsappNumber],
                  [
                    "Linked listings",
                    provider.data._count.properties.toLocaleString(ui.locale),
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted-foreground text-xs">
                      {ui(label ?? "")}
                    </dt>
                    <dd className="mt-1 font-medium break-words">
                      {value || ui("Not provided")}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="text-muted-foreground text-sm">
                {ui(
                  provider.data.contactConsent
                    ? "Contact consent recorded"
                    : "Contact consent not recorded",
                )}
              </p>
              <Button
                variant="outline"
                className="w-fit"
                onClick={() =>
                  onAction({
                    kind: "verification",
                    id: target.id,
                    name:
                      providerData!.businessName || provider.data!.user.email,
                    isVerified: !provider.data!.isVerified,
                  })
                }
              >
                <ShieldCheck className="size-4" />
                {ui(
                  provider.data.isVerified
                    ? "Remove verification"
                    : "Record verification",
                )}
              </Button>
            </div>
          )}
          {target.kind === "listing" && listing.data && (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-lg font-semibold">
                  {listing.data.title || ui("Untitled listing")}
                </h3>
                <div className="mt-2 flex items-center gap-2">
                  <AdminStatus status={listing.data.status} />
                  <span className="text-sm">
                    {listing.data.currency
                      ? formatPrice(
                          listing.data.price,
                          listing.data.currency,
                          ui.language,
                        )
                      : ui("Currency requires review")}
                  </span>
                </div>
              </div>
              {hasDemoPhotos(listing.data.media) && (
                <p className="text-muted-foreground rounded-lg border p-3 text-sm">
                  {ui(
                    "Illustrative demo photos — these do not show the listed property.",
                  )}
                </p>
              )}
              {listing.data.media.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {listing.data.media.map((media, index) => (
                    <div
                      key={media.publicId}
                      className="bg-muted relative aspect-[4/3] overflow-hidden rounded-lg"
                    >
                      <Image
                        src={media.url}
                        alt={ui("Photo {{count}}", { count: index + 1 })}
                        fill
                        sizes="(min-width: 640px) 300px, 45vw"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
              <p className="text-muted-foreground text-sm">
                {listing.data.provider.businessName ||
                  listing.data.provider.user.email}{" "}
                · {listing.data.city}
              </p>
              <p className="text-sm">{listing.data.address}</p>
              <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                {listing.data.description}
              </p>
              {listing.data.publicHref ? (
                <Button
                  variant="outline"
                  render={<Link href={listing.data.publicHref} />}
                >
                  {ui("Open public listing")}
                  <ExternalLink className="size-4" />
                </Button>
              ) : (
                <p className="text-muted-foreground text-xs">
                  {ui(
                    "This listing is not publicly available. Inspection does not publish it.",
                  )}
                </p>
              )}
            </div>
          )}
        </AdminFeedback>
      </DialogContent>
    </Dialog>
  );
}
