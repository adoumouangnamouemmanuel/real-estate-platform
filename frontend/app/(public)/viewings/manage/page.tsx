import { Suspense } from "react";
import { ViewingManagement } from "@/components/property/ViewingManagement";
export const metadata = {
  title: "Manage your viewing | Lumavok Real State",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Suspense fallback={<p>Loading viewing…</p>}>
      <ViewingManagement />
    </Suspense>
  );
}
