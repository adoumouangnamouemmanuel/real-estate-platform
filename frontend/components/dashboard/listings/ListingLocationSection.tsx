"use client";
import { useLocations } from "@/hooks/useLocations";
import { useFormContext, useWatch } from "react-hook-form";
import { useUi } from "@/components/common/UiText";
import { DashboardSection } from "@/components/dashboard/DashboardSection";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { COUNTRIES } from "@/constants/countries";
import type { ListingFormValues } from "@/lib/validation/listing";

export function ListingLocationSection() {
  const ui = useUi();
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useFormContext<ListingFormValues>();
  const country = useWatch({ control, name: "countryCode" });
  const city = useWatch({ control, name: "city" });
  const locations = useLocations();
  const cities = (locations.data ?? []).filter(
    (item) => !country || item.countryCode === country,
  );
  const selectedCity = cities.find(
    (item) => item.name.toLocaleLowerCase() === city?.toLocaleLowerCase(),
  );
  return (
    <DashboardSection
      title="Location"
      description="Start with the country, then tell people exactly where the property is."
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FormField
            label={ui("Country")}
            htmlFor="listing-country"
            error={errors.countryCode?.message}
          >
            <select
              id="listing-country"
              className="w-full"
              {...register("countryCode", {
                setValueAs: (value) => value || undefined,
                onChange: (event) => {
                  const selected = COUNTRIES.find(
                    (item) => item.code === event.target.value,
                  );
                  setValue("city", "", { shouldDirty: true });
                  setValue("district", "", { shouldDirty: true });
                  setValue("region", "", { shouldDirty: true });
                  if (selected)
                    setValue("currency", selected.currency, {
                      shouldDirty: true,
                    });
                },
              })}
            >
              <option value="">{ui("Choose a country")}</option>
              {COUNTRIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {ui(item.name)}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        <FormField
          label={ui("City")}
          htmlFor="listing-city"
          error={errors.city?.message}
        >
          <Input
            id="listing-city"
            list="listing-city-options"
            autoComplete="address-level2"
            maxLength={100}
            placeholder={ui("Choose a suggestion or type your city")}
            aria-invalid={!!errors.city}
            {...register("city", {
              onChange: () => setValue("district", "", { shouldDirty: true }),
            })}
          />
          <datalist id="listing-city-options">
            {cities.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
        </FormField>
        <FormField
          label={ui("District")}
          htmlFor="listing-district"
          error={errors.district?.message}
        >
          <Input
            id="listing-district"
            list="listing-district-options"
            maxLength={100}
            placeholder={ui("Neighborhood, sector or village")}
            aria-invalid={!!errors.district}
            {...register("district")}
          />
          <datalist id="listing-district-options">
            {selectedCity?.districts.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
        </FormField>
        <p className="text-muted-foreground text-sm leading-relaxed sm:col-span-2">
          {ui(
            "Suggestions are optional. You can enter a city or neighborhood that is not listed.",
          )}
        </p>
        {locations.isError && (
          <div
            role="status"
            className="text-muted-foreground text-sm sm:col-span-2"
          >
            {ui(
              "Location suggestions are unavailable. You can still type your location.",
            )}{" "}
            <Button
              type="button"
              variant="ghost"
              onClick={() => void locations.refetch()}
            >
              {ui("Retry")}
            </Button>
          </div>
        )}
        <FormField
          label={ui("Region or province (optional)")}
          htmlFor="listing-region"
          error={errors.region?.message}
        >
          <Input
            id="listing-region"
            autoComplete="address-level1"
            maxLength={100}
            {...register("region")}
          />
        </FormField>
        <div className="sm:col-span-2">
          <FormField
            label={ui("Address")}
            htmlFor="listing-address"
            error={errors.address?.message}
          >
            <Input
              id="listing-address"
              maxLength={250}
              placeholder={ui("Street, sector, landmark and useful directions")}
              aria-invalid={!!errors.address}
              {...register("address")}
            />
          </FormField>
          <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
            {ui(
              "This address is public. Use useful directions without sharing private access codes.",
            )}
          </p>
        </div>
      </div>
    </DashboardSection>
  );
}
