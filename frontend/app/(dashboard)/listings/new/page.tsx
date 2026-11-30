import { getServerUi } from "@/lib/server-locale";

import { DashboardPageContainer } from "@/components/dashboard/DashboardPageContainer";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { ListingForm } from "@/components/dashboard/listings/ListingForm";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Add Property") + " | " + APP_NAME,
    description: ui("Create a new property listing."),
  };
}

export default function NewListingPage() {
  return (
    <DashboardPageContainer>
      <DashboardPageHeader
        title="Add Property"
        description="Fill in as much as you have — it saves automatically as a draft."
        breadcrumbs={[
          { label: "My Properties", href: ROUTES.LISTINGS },
          { label: "Add Property" },
        ]}
      />
      <ListingForm mode="create" />
    </DashboardPageContainer>
  );
}
