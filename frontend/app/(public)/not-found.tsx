import { Compass } from "lucide-react";
import { UiText } from "@/components/common/UiText";
import Link from "next/link";

import { EmptyState } from "@/components/common/EmptyState";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/constants/routes";

export default function NotFound() {
  return (
    <div className="container-page flex flex-1 items-center justify-center py-12">
      <div className="border-border bg-card w-full max-w-lg rounded-[2rem] border">
        <EmptyState
          headingAs="h1"
          icon={Compass}
          title="Page not found"
          description="The page you're looking for doesn't exist or may have been moved."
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
