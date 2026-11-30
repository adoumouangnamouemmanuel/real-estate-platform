import { ShieldCheck } from "lucide-react";
import { getServerUi } from "@/lib/server-locale";
import { UiText } from "@/components/common/UiText";
import Link from "next/link";

import { EmptyState } from "@/components/common/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { APP_NAME } from "@/constants/config";
import { ROUTES } from "@/constants/routes";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Access denied") + " | " + APP_NAME,
  };
}

export default function ForbiddenPage() {
  return (
    <div className="container-page flex flex-1 items-center justify-center py-12">
      <div className="border-border bg-card w-full max-w-lg rounded-[2rem] border">
        <EmptyState
          headingAs="h1"
          icon={ShieldCheck}
          title="Access denied"
          description="Your account doesn't have permission to view this page."
          action={
            <Link href={ROUTES.HOME} className={buttonVariants()}>
              <UiText text={"Back to home"} />
            </Link>
          }
        />
      </div>
    </div>
  );
}
