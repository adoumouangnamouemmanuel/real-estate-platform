import { getServerUi } from "@/lib/server-locale";
import { UiText } from "@/components/common/UiText";
import { Suspense } from "react";
import { ViewingManagement } from "@/components/property/ViewingManagement";
export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Manage your viewing | Lumavok Real State"),
    referrer: "no-referrer",
    robots: { index: false, follow: false },
  };
}
export default function Page() {
  return (
    <Suspense
      fallback={
        <p>
          <UiText text={"Loading viewing…"} />
        </p>
      }
    >
      <ViewingManagement />
    </Suspense>
  );
}
