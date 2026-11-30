import type { Metadata } from "next";
import { EditListingView } from "@/components/dashboard/listings/EditListingView";
import { APP_NAME } from "@/constants/config";
export const metadata: Metadata = { title: "Edit listing | " + APP_NAME };
export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditListingView id={id} />;
}
