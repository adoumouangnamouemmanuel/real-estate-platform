import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FormProvider, useForm } from "react-hook-form";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import {
  validateForPublish,
  type ListingFormValues,
} from "@/lib/validation/listing";
import { propertyDetailsSchema } from "@/lib/validation/property-details";
import { ListingDetailsSection } from "./ListingDetailsSection";
function Harness({
  category = "house",
  listingType = "RENT",
}: {
  category?: string;
  listingType?: "SALE" | "RENT";
}) {
  const form = useForm<ListingFormValues>({
    defaultValues: {
      title: "Pilot",
      category,
      listingType,
      details: { additional: [] },
    },
  });
  return (
    <FormProvider {...form}>
      <ListingDetailsSection />
    </FormProvider>
  );
}
describe("rich optional listing details", () => {
  it("offers category-aware utilities and rent terms without requiring unrelated fields", () => {
    renderWithQueryClient(<Harness category="land" listingType="SALE" />);
    expect(screen.getByLabelText("Water supply")).toBeInTheDocument();
    expect(screen.getByLabelText("Property documents")).toBeInTheDocument();
    expect(screen.queryByLabelText("Furnishing")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Deposit (months of rent)"),
    ).not.toBeInTheDocument();
  });
  it("adds and removes structured custom specifications", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Harness />);
    await user.click(
      screen.getByRole("button", { name: "Add another detail" }),
    );
    await user.type(screen.getByLabelText("Detail label"), "Ceiling height");
    await user.type(screen.getByLabelText("Detail value"), "3.2 metres");
    expect(screen.getByLabelText("Detail value")).toHaveValue("3.2 metres");
    await user.click(
      screen.getByRole("button", { name: "Remove extra detail 1" }),
    );
    expect(screen.queryByLabelText("Detail label")).not.toBeInTheDocument();
  });
  it("bounds inputs and blocks incomplete custom rows only at publication", () => {
    expect(
      propertyDetailsSchema.safeParse({
        additional: [{ label: "Height", value: "" }],
      }).success,
    ).toBe(true);
    expect(propertyDetailsSchema.safeParse({ floorNumber: 201 }).success).toBe(
      false,
    );
    const result = validateForPublish({
      title: "Pilot",
      description: "Details",
      city: "Saaba",
      address: "Sector 3",
      category: "house",
      listingType: "SALE",
      price: 150000,
      currency: "XOF",
      feesDescription: "None",
      media: [
        { url: "https://example.test/a.webp", publicId: "image", order: 0 },
      ],
      details: { additional: [{ label: "Height", value: "" }] },
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.errors.some((error) => error.field === "details")).toBe(
        true,
      );
  });
});
