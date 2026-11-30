import { UiText } from "@/components/common/UiText";
import type { ReactNode } from "react";

import {
  Breadcrumbs,
  type BreadcrumbItem,
} from "@/components/dashboard/Breadcrumbs";

interface DashboardPageHeaderProps {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  action?: ReactNode;
}

/** The title/breadcrumb/primary-action row every dashboard page opens with. */
export function DashboardPageHeader({
  title,
  description,
  breadcrumbs,
  action,
}: DashboardPageHeaderProps) {
  return (
    <div className="workspace-page-header flex flex-col gap-3">
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumbs items={breadcrumbs} />
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="text-dashboard-title">
            <UiText text={title} />
          </h1>
          {description && (
            <p className="text-muted-foreground text-sm">
              <UiText text={description} />
            </p>
          )}
        </div>
        {action}
      </div>
    </div>
  );
}
