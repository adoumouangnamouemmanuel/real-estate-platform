"use client";
import { useFormContext, useWatch } from "react-hook-form";
import { Check, ArrowDown } from "lucide-react";
import { useUi } from "@/components/common/UiText";
import {
  validateForPublish,
  type ListingFormValues,
} from "@/lib/validation/listing";

export function ListingEditorGuide() {
  const ui = useUi(),
    { control } = useFormContext<ListingFormValues>();
  const values = useWatch({ control }) as ListingFormValues;
  const validation = validateForPublish(values);
  const missing = validation.success ? [] : validation.errors;
  const steps = [
    {
      label: "Basics",
      section: 0,
      fields: ["title", "description", "category", "listingType"],
    },
    {
      label: "Location",
      section: 1,
      fields: ["city", "address", "countryCode"],
    },
    {
      label: "Pricing",
      section: 2,
      fields: ["price", "currency", "rentPeriod", "feesDescription"],
    },
    { label: "Details", section: 3, fields: ["details", "landSizeSqm"] },
    { label: "Photos", section: 5, fields: ["media"] },
  ];
  const complete = steps.filter(
    (step) => !missing.some((issue) => step.fields.includes(issue.field)),
  ).length;
  const next = steps.find((step) =>
    missing.some((issue) => step.fields.includes(issue.field)),
  );
  return (
    <section
      className="border-border bg-card rounded-3xl border p-5 sm:p-6"
      aria-label={ui("Your listing guide")}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">
            {ui("Build a listing people can understand")}
          </h2>
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm leading-relaxed">
            {ui(
              "Work through the sections below. Drafts save automatically. Optional specifications help people decide whether to contact you.",
            )}
          </p>
        </div>
        <span className="bg-primary/5 text-primary rounded-full px-3 py-2 text-sm font-semibold">
          {ui("{{done}} of {{total}} sections ready", {
            done: complete,
            total: steps.length,
          })}
        </span>
      </div>
      <progress
        className="accent-primary mt-5 h-2 w-full"
        value={complete}
        max={steps.length}
        aria-label={ui("Listing readiness")}
      />
      {next && (
        <a
          className="text-primary mt-4 flex min-h-11 items-center gap-2 text-sm font-medium"
          href={`#listing-section-${next.section}`}
        >
          <ArrowDown className="size-4" aria-hidden />
          {ui("Continue with {{section}}", { section: ui(next.label) })}
        </a>
      )}
      {validation.success && (
        <p className="text-primary mt-4 flex items-center gap-2 text-sm">
          <Check className="size-4" aria-hidden />
          {ui("Ready to publish")}
        </p>
      )}
    </section>
  );
}
