"use client";

import { useFormContext, useWatch } from "react-hook-form";

import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import type { ListingFormValues } from "@/lib/validation/listing";

/** Price, labeled per Sale vs. Rent (chosen in Basics) so "price" always reads unambiguously. */
export function ListingPricingSection() {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ListingFormValues>();
  const listingType = useWatch({ control, name: "listingType" });

  const label = listingType === "RENT" ? "Rent" : "Price";

  return (
    <DashboardSection title="Pricing" description="What it costs.">
      <FormField
        label={label}
        htmlFor="listing-price"
        error={errors.price?.message}
      >
        <Input
          id="listing-price"
          type="number"
          min={0}
          inputMode="numeric"
          aria-invalid={!!errors.price}
          {...register("price", {
            // Not valueAsNumber: an empty input reports NaN under that option,
            // which the schema's z.number() rejects outright — coerce empty
            // to undefined instead, so an untouched price stays draft-valid.
            setValueAs: (value) => (value === "" ? undefined : Number(value)),
          })}
        />
      </FormField>
      <FormField
        label="Currency"
        htmlFor="listing-currency"
        error={errors.currency?.message}
      >
        <select
          id="listing-currency"
          className="border-input rounded-md border p-2"
          {...register("currency")}
        >
          <option value="">Choose currency</option>
          {["GHS", "XOF", "XAF", "NGN", "KES", "ZAR", "USD", "EUR", "GBP"].map(
            (currency) => (
              <option key={currency}>{currency}</option>
            ),
          )}
        </select>
      </FormField>
      {listingType === "RENT" && (
        <FormField label="Rental period" htmlFor="listing-period">
          <select
            id="listing-period"
            className="border-input rounded-md border p-2"
            {...register("rentPeriod")}
          >
            <option value="">Choose period</option>
            {["DAY", "WEEK", "MONTH", "YEAR"].map((period) => (
              <option key={period}>{period}</option>
            ))}
          </select>
        </FormField>
      )}
      <FormField
        label="Additional fees and payment terms"
        htmlFor="listing-fees"
      >
        <Input
          id="listing-fees"
          placeholder="Disclose fees, or state that there are no additional fees."
          {...register("feesDescription")}
        />
      </FormField>
    </DashboardSection>
  );
}
