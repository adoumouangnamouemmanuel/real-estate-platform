"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { DashboardPageContainer } from "@/components/dashboard/DashboardPageContainer";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { ListingForm } from "./ListingForm";
import { useListingForEdit } from "@/hooks/useListingEditor";
import { Loading } from "@/components/common/Loading";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { ROUTES } from "@/constants/routes";

export function EditListingView({ id }: { id: string }) {
  const ui = useUi();
  const query = useListingForEdit(id);
  if (query.isPending) return <Loading />;
  if (query.isError)
    return (
      <ErrorState
        title={ui("Could not load this listing")}
        description={getErrorMessage(query.error)}
        action={
          <Button onClick={() => void query.refetch()}>
            <UiText text={"Retry"} />
          </Button>
        }
      />
    );
  const listing = query.data;
  return (
    <DashboardPageContainer>
      <DashboardPageHeader
        title={listing.title || ui("Untitled Listing")}
        description={ui("Edit your listing details, pricing, and photos.")}
        breadcrumbs={[
          { label: "My Properties", href: ROUTES.LISTINGS },
          { label: listing.title || "Untitled Listing" },
          { label: "Edit" },
        ]}
      />
      <ListingForm mode="edit" listing={listing} />
    </DashboardPageContainer>
  );
}
