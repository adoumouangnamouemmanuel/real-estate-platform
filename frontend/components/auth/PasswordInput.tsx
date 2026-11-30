"use client";
import { useUi } from "@/components/common/UiText";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Input with a show/hide toggle. Accepts `ref` as a plain prop (React 19) so it works as a React Hook Form register() target. */
function PasswordInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  const ui = useUi();
  const [visible, setVisible] = useState(false);

  return (
    <div data-password-field className="relative">
      <Input
        type={visible ? "text" : "password"}
        className={cn("pr-10", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? ui("Hide password") : ui("Show password")}
        aria-pressed={visible}
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute inset-y-0 right-0 flex min-h-11 w-12 cursor-pointer items-center justify-center rounded-xl outline-none focus-visible:ring-3"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden />
        ) : (
          <Eye className="size-4" aria-hidden />
        )}
      </button>
    </div>
  );
}

export { PasswordInput };
