"use client";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
import { useUi } from "@/components/common/UiText";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  DETAIL_NUMBER_FIELDS,
  DETAIL_SELECT_FIELDS,
  detailApplies,
} from "@/constants/propertyDetails";
import type { ListingFormValues } from "@/lib/validation/listing";

export function ListingDetailsSection() {
  const ui = useUi();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ListingFormValues>();
  const category = useWatch({ control, name: "category" }),
    listingType = useWatch({ control, name: "listingType" });
  const { fields, append, remove } = useFieldArray({
    control,
    name: "details.additional",
  });
  return (
    <DashboardSection
      title="Property specifications"
      description="Everything here is optional. Add the facts you know, and leave the rest blank."
    >
      <div
        id="listing-rich-details"
        tabIndex={-1}
        className="grid gap-5 sm:grid-cols-2"
      >
        {DETAIL_SELECT_FIELDS.filter((field) =>
          detailApplies(field.name, category, listingType),
        ).map((field) => (
          <FormField
            key={field.name}
            label={ui(field.label)}
            htmlFor={`listing-detail-${field.name}`}
            error={errors.details?.[field.name]?.message}
          >
            <select
              id={`listing-detail-${field.name}`}
              className="w-full"
              {...register(`details.${field.name}`, {
                setValueAs: (value) => value || undefined,
              })}
            >
              <option value="">{ui("Not specified")}</option>
              {field.options.map(([value, label]) => (
                <option key={value} value={value}>
                  {ui(label)}
                </option>
              ))}
            </select>
          </FormField>
        ))}
        {DETAIL_NUMBER_FIELDS.filter((field) =>
          detailApplies(field.name, category, listingType),
        ).map((field) => (
          <FormField
            key={field.name}
            label={ui(field.label)}
            htmlFor={`listing-detail-${field.name}`}
            error={errors.details?.[field.name]?.message}
          >
            <Input
              id={`listing-detail-${field.name}`}
              type="number"
              min={field.min}
              max={field.max}
              inputMode="numeric"
              {...register(`details.${field.name}`, {
                setValueAs: (value) =>
                  value === "" || value == null ? undefined : Number(value),
              })}
            />
          </FormField>
        ))}
        <FormField
          label={ui("Available from (optional)")}
          htmlFor="listing-available-from"
          error={errors.details?.availableFrom?.message}
        >
          <Input
            id="listing-available-from"
            type="date"
            {...register("details.availableFrom", {
              setValueAs: (value) => value || undefined,
            })}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField
            label={ui("Document and tenure notes (optional)")}
            htmlFor="listing-document-notes"
            error={errors.details?.documentNotes?.message}
          >
            <textarea
              id="listing-document-notes"
              rows={3}
              maxLength={1500}
              className="border-border bg-background w-full rounded-xl border p-3 text-base"
              placeholder={ui(
                "Explain the document status and what buyers should verify. Do not include personal document numbers.",
              )}
              {...register("details.documentNotes")}
            />
          </FormField>
          <p className="text-muted-foreground mt-2 text-xs">
            {ui(
              "These are provider statements, not verification of ownership. Buyers must check original documents.",
            )}
          </p>
        </div>
        <div className="border-border flex flex-col gap-4 border-t pt-5 sm:col-span-2">
          <div>
            <h3 className="font-semibold">
              {ui("Make room for the details that matter")}
            </h3>
            <p className="text-muted-foreground mt-1 text-sm">
              {ui(
                "Add up to 12 extra specifications: ceiling height, room dimensions, plot frontage, access or anything useful.",
              )}
            </p>
          </div>
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="border-border bg-muted/20 grid min-w-0 gap-3 rounded-2xl border p-4 sm:grid-cols-[1fr_1.5fr_auto]"
            >
              <FormField
                label={ui("Detail label")}
                htmlFor={`extra-label-${index}`}
                error={errors.details?.additional?.[index]?.label?.message}
              >
                <Input
                  id={`extra-label-${index}`}
                  maxLength={80}
                  placeholder={ui("For example: Ceiling height")}
                  {...register(`details.additional.${index}.label`)}
                />
              </FormField>
              <FormField
                label={ui("Detail value")}
                htmlFor={`extra-value-${index}`}
                error={errors.details?.additional?.[index]?.value?.message}
              >
                <Input
                  id={`extra-value-${index}`}
                  maxLength={500}
                  placeholder={ui("For example: 3.2 metres")}
                  {...register(`details.additional.${index}.value`)}
                />
              </FormField>
              <Button
                type="button"
                variant="ghost"
                className="self-end"
                aria-label={ui("Remove extra detail {{number}}", {
                  number: index + 1,
                })}
                onClick={() => remove(index)}
              >
                <Trash2 aria-hidden />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 max-w-full self-start whitespace-normal"
            disabled={fields.length >= 12}
            onClick={() => append({ label: "", value: "" })}
          >
            <Plus aria-hidden />
            {ui("Add another detail")}
          </Button>
          {fields.length > 0 && (
            <p className="text-muted-foreground text-xs">
              {ui(
                "Complete both fields in each extra detail, or remove the empty row.",
              )}
            </p>
          )}
        </div>
      </div>
    </DashboardSection>
  );
}
