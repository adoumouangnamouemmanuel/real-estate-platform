"use client";
import { useUi } from "@/components/common/UiText";
import {
  DETAIL_NUMBER_FIELDS,
  DETAIL_SELECT_FIELDS,
  detailApplies,
} from "@/constants/propertyDetails";
import { propertyDetailsSchema } from "@/lib/validation/property-details";
export function PropertySpecifications({
  details,
  category,
  listingType,
}: {
  details: unknown;
  category?: string;
  listingType?: string;
}) {
  const ui = useUi();
  const result = propertyDetailsSchema.safeParse(details);
  if (!result.success) return null;
  const data = result.data;
  const entries: Array<{
    label: string;
    value: string | number;
    builtIn: boolean;
    translatedValue?: boolean;
    date?: boolean;
  }> = [];
  for (const field of DETAIL_SELECT_FIELDS.filter((field) =>
    detailApplies(field.name, category, listingType),
  )) {
    const option = field.options.find(([value]) => value === data[field.name]);
    if (option)
      entries.push({
        label: field.label,
        value: option[1],
        builtIn: true,
        translatedValue: true,
      });
  }
  for (const field of DETAIL_NUMBER_FIELDS.filter((field) =>
    detailApplies(field.name, category, listingType),
  )) {
    const value = data[field.name];
    if (value !== undefined)
      entries.push({ label: field.label, value, builtIn: true });
  }
  if (data.availableFrom)
    entries.push({
      label: "Available from",
      value: data.availableFrom,
      builtIn: true,
      date: true,
    });
  for (const entry of data.additional ?? [])
    if (entry.label.trim() && entry.value.trim())
      entries.push({ ...entry, builtIn: false });
  if (!entries.length && !data.documentNotes) return null;
  return (
    <section className="py-8">
      <h2 className="mb-5 text-xl font-semibold tracking-tight">
        {ui("Property specifications")}
      </h2>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {entries.map((entry, index) => (
          <div key={index} className="border-border min-w-0 border-b py-4">
            <dt className="text-muted-foreground text-sm">
              {entry.builtIn ? ui(entry.label) : entry.label}
            </dt>
            <dd className="mt-1 font-medium [overflow-wrap:anywhere] whitespace-pre-wrap">
              {entry.translatedValue
                ? ui(String(entry.value))
                : entry.date
                  ? new Intl.DateTimeFormat(ui.locale, {
                      dateStyle: "long",
                      timeZone: "UTC",
                    }).format(new Date(`${entry.value}T00:00:00Z`))
                  : typeof entry.value === "number"
                    ? new Intl.NumberFormat(ui.locale).format(entry.value)
                    : entry.value}
            </dd>
          </div>
        ))}
      </dl>
      {data.documentNotes && (
        <p className="mt-5 leading-relaxed whitespace-pre-wrap">
          {data.documentNotes}
        </p>
      )}
      {data.landDocument && (
        <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
          {ui(
            "These are provider statements, not verification of ownership. Buyers must check original documents.",
          )}
        </p>
      )}
    </section>
  );
}
