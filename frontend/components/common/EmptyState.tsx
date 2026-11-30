import { UiText } from "@/components/common/UiText";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
  headingAs?: "p" | "h1" | "h2";
  icon?: LucideIcon;
}

export function EmptyState({
  title,
  description,
  action,
  headingAs: Heading = "p",
  icon: Icon,
}: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center sm:p-10">
      {Icon && (
        <span className="bg-primary/8 text-primary mb-1 flex size-16 items-center justify-center rounded-2xl">
          <Icon className="size-7" aria-hidden />
        </span>
      )}
      <Heading
        className={
          Heading === "h1"
            ? "text-2xl font-semibold tracking-tight"
            : "text-base font-semibold"
        }
      >
        <UiText text={title} />
      </Heading>
      {description && (
        <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">
          <UiText text={description} />
        </p>
      )}
      {action}
    </div>
  );
}
