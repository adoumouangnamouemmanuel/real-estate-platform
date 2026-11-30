import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { UiText } from "@/components/common/UiText";

const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        secondary: "bg-secondary text-secondary-foreground",
        outline: "border-border bg-background border",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, className }))}
      {...props}
    >
      {typeof props.children === "string" ? (
        <UiText text={props.children} />
      ) : (
        props.children
      )}
    </span>
  );
}

export { Badge, badgeVariants };
