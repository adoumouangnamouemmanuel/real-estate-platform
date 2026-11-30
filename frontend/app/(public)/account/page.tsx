import { RequireAuth } from "@/components/auth/RequireAuth";
import { AccountProfileView } from "@/components/account/AccountProfileView";
import { PageHeader } from "@/components/common/PageHeader";
import { getServerUi } from "@/lib/server-locale";
export async function generateMetadata() {
  const ui = await getServerUi();
  return { title: ui("Your account") + " | Lumavok" };
}
export default function AccountPage() {
  return (
    <RequireAuth>
      <div className="flex flex-1 flex-col">
        <PageHeader
          title="Your account"
          lede="Your identity, your business and how people reach you."
        />
        <div className="container-page py-8">
          <AccountProfileView />
        </div>
      </div>
    </RequireAuth>
  );
}
