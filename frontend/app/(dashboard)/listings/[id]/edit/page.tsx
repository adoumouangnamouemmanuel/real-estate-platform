import { getServerUi } from "@/lib/server-locale";
import { EditListingView } from "@/components/dashboard/listings/EditListingView";
import { APP_NAME } from "@/constants/config";
export async function generateMetadata() {
  const ui = await getServerUi();
  return { title: ui("Edit listing") + " | " + APP_NAME };
}
export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditListingView id={id} />;
}
