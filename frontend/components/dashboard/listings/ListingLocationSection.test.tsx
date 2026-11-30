"use client";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import { locationService } from "@/services/location.service";
import type { SearchLocation } from "@/services/location.service";
import type { ListingFormValues } from "@/lib/validation/listing";
import { ListingLocationSection } from "./ListingLocationSection";
vi.mock("@/services/location.service", () => ({
  locationService: { getLocations: vi.fn() },
}));
const catalogue: SearchLocation[] = [
  {
    id: "bf",
    name: "Ouagadougou",
    countryCode: "BF",
    districts: [{ id: "q1", name: "Ouaga 2000" }],
  },
  {
    id: "gh",
    name: "Accra",
    countryCode: "GH",
    districts: [{ id: "q2", name: "Osu" }],
  },
];
beforeEach(() =>
  vi.mocked(locationService.getLocations).mockResolvedValue(catalogue),
);
function Harness({
  city = "",
  region = "",
}: {
  city?: string;
  region?: string;
}) {
  const form = useForm<ListingFormValues>({
    defaultValues: {
      title: "Pilot",
      countryCode: "BF",
      currency: "XOF",
      city,
      district: "",
      region,
      address: "",
    },
  });
  const currency = useWatch({ control: form.control, name: "currency" });
  return (
    <FormProvider {...form}>
      <ListingLocationSection />
      <output aria-label="Selected currency">{currency}</output>
    </FormProvider>
  );
}
describe("country-aware listing location", () => {
  it("starts with Burkina suggestions and filters other countries out", async () => {
    renderWithQueryClient(<Harness />);
    await waitFor(() =>
      expect(
        document.querySelector(
          '#listing-city-options option[value="Ouagadougou"]',
        ),
      ).not.toBeNull(),
    );
    expect(
      document.querySelector('#listing-city-options option[value="Accra"]'),
    ).toBeNull();
    expect(screen.getByLabelText("Country")).toHaveValue("BF");
    expect(screen.getByLabelText("Selected currency")).toHaveTextContent("XOF");
  });
  it("accepts custom cities, sectors, region and useful directions", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Harness />);
    await user.type(screen.getByLabelText("City"), "Saaba");
    await user.type(screen.getByLabelText("District"), "Secteur 3");
    await user.type(
      screen.getByLabelText("Region or province (optional)"),
      "Kadiogo",
    );
    await user.type(screen.getByLabelText("Address"), "Near the school");
    expect(screen.getByLabelText("City")).toHaveValue("Saaba");
    expect(screen.getByLabelText("District")).toHaveValue("Secteur 3");
  });
  it("country changes reset dependent places and choose the local currency", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Harness city="Ouagadougou" region="Kadiogo" />);
    await user.type(screen.getByLabelText("District"), "Ouaga 2000");
    await user.selectOptions(screen.getByLabelText("Country"), "GH");
    expect(screen.getByLabelText("City")).toHaveValue("");
    expect(screen.getByLabelText("District")).toHaveValue("");
    expect(screen.getByLabelText("Region or province (optional)")).toHaveValue(
      "",
    );
    expect(screen.getByLabelText("Selected currency")).toHaveTextContent("GHS");
    await waitFor(() =>
      expect(
        document.querySelector('#listing-city-options option[value="Accra"]'),
      ).not.toBeNull(),
    );
    await user.selectOptions(screen.getByLabelText("Country"), "CM");
    expect(screen.getByLabelText("Selected currency")).toHaveTextContent("XAF");
  });
  it("clears a neighborhood when the city changes without forcing catalogue membership", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Harness city="Ouagadougou" />);
    await user.type(screen.getByLabelText("District"), "Ouaga 2000");
    await user.clear(screen.getByLabelText("City"));
    await user.type(screen.getByLabelText("City"), "Koudougou");
    expect(screen.getByLabelText("District")).toHaveValue("");
    expect(screen.getByLabelText("District")).toBeEnabled();
  });
  it("preserves precise legacy city and region values", () => {
    renderWithQueryClient(<Harness city="Ada Foah" region="Greater Accra" />);
    expect(screen.getByLabelText("City")).toHaveValue("Ada Foah");
    expect(screen.getByLabelText("Region or province (optional)")).toHaveValue(
      "Greater Accra",
    );
  });
  it("supports free entry and retry when suggestions fail", async () => {
    vi.mocked(locationService.getLocations).mockRejectedValueOnce(
      new Error("Offline"),
    );
    const user = userEvent.setup();
    renderWithQueryClient(<Harness />);
    expect(
      await screen.findByText(
        "Location suggestions are unavailable. You can still type your location.",
      ),
    ).toBeVisible();
    await user.type(screen.getByLabelText("City"), "Saaba");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(
        document.querySelector(
          '#listing-city-options option[value="Ouagadougou"]',
        ),
      ).not.toBeNull(),
    );
    expect(screen.getByLabelText("City")).toHaveValue("Saaba");
  });
});
