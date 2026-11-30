import type { ReactNode } from "react";

/** The shared content-width wrapper every dashboard page renders inside. */
export function DashboardPageContainer({ children }: { children: ReactNode }) {
  return (
    <div className="container-dashboard workspace-content flex flex-1 flex-col gap-7 pb-10 md:pb-10">
      {children}
    </div>
  );
}
