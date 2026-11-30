"use client";
import { cn } from "@/lib/utils";
import { useUi } from "@/components/common/UiText";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const ui = useUi();
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-border bg-background flex min-h-12 w-full min-w-0 rounded-xl border px-4 text-base outline-none md:text-sm",
        "placeholder:text-muted-foreground",
        "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-invalid:ring-3",
        "disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
      {...props}
      placeholder={props.placeholder ? ui(props.placeholder) : undefined}
      aria-label={props["aria-label"] ? ui(props["aria-label"]) : undefined}
      title={props.title ? ui(props.title) : undefined}
    />
  );
}

export { Input };
