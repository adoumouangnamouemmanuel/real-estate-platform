"use client";
import { UiText, useUi } from "@/components/common/UiText";

import { MessageCircle } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { getWhatsAppLink } from "@/lib/whatsapp";

interface WhatsAppCTAProps {
  message: string;
  endpoint: string;
  label?: string;
}

/**
 * Domain-agnostic — used by both the property detail page and the developer profile page.
 * Fetches the deeplink on click rather than embedding it in the DOM (docs/ARCHITECTURE.md §8's
 * number-masking design).
 */
export function WhatsAppCTA({
  endpoint,
  label = "Contact on WhatsApp",
}: WhatsAppCTAProps) {
  const ui = useUi();
  const [link, setLink] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setIsLoading(true);
    setError(null);

    try {
      const { deeplink } = await getWhatsAppLink(endpoint);
      setLink(deeplink);
      window.open(deeplink, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button onClick={handleClick} disabled={isLoading} className="gap-2">
        <MessageCircle aria-hidden />
        {isLoading ? ui("Opening WhatsApp…") : ui(label)}
      </Button>
      {link && (
        <a href={link} target="_blank" rel="noopener noreferrer">
          <UiText text={"Continue to WhatsApp"} />
        </a>
      )}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          <UiText text={error} />
        </p>
      )}
    </div>
  );
}
