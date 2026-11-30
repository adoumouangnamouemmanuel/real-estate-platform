import { AccountProfileView } from "@/components/account/AccountProfileView";
import { DashboardPageContainer } from "@/components/dashboard/DashboardPageContainer";
import { DashboardPageHeader } from "@/components/dashboard/DashboardPageHeader";
import { getServerUi } from "@/lib/server-locale";
export async function generateMetadata() {
  const ui = await getServerUi();
  return { title: ui("Profile & Company") + " | Lumavok" };
}
export default function ProfilePage() {
  return (
    <DashboardPageContainer>
      <DashboardPageHeader
        title="Profile & Company"
        description="Your identity, your business and how people reach you."
      />
      <AccountProfileView />
    </DashboardPageContainer>
  );
}
