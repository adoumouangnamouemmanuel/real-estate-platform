export const DETAIL_SELECT_FIELDS = [
  {
    name: "condition",
    label: "Property condition",
    options: [
      ["NEW", "New build"],
      ["GOOD", "Good condition"],
      ["RENOVATION", "Needs renovation"],
      ["UNDER_CONSTRUCTION", "Under construction"],
    ],
  },
  {
    name: "furnishing",
    label: "Furnishing",
    options: [
      ["UNFURNISHED", "Unfurnished"],
      ["SEMI_FURNISHED", "Partly furnished"],
      ["FURNISHED", "Fully furnished"],
    ],
  },
  {
    name: "waterSupply",
    label: "Water supply",
    options: [
      ["MAINS", "Mains water"],
      ["BOREHOLE", "Borehole"],
      ["WELL", "Well"],
      ["TANK", "Water tank"],
      ["NONE", "No water supply"],
    ],
  },
  {
    name: "electricity",
    label: "Electricity supply",
    options: [
      ["GRID", "Grid power"],
      ["SOLAR", "Solar power"],
      ["GENERATOR", "Generator"],
      ["NONE", "No electricity"],
    ],
  },
  {
    name: "roadAccess",
    label: "Road access",
    options: [
      ["PAVED", "Paved road"],
      ["UNPAVED", "Unpaved road"],
    ],
  },
  {
    name: "landDocument",
    label: "Property documents",
    options: [
      ["TITLE_DEED", "Title deed"],
      ["ALLOCATION_LETTER", "Allocation letter"],
      ["OTHER", "Other document"],
      ["NOT_PROVIDED", "Not provided"],
    ],
  },
] as const;
export const DETAIL_NUMBER_FIELDS = [
  { name: "livingRooms", label: "Living rooms", min: 0, max: 100 },
  { name: "kitchens", label: "Kitchens", min: 0, max: 100 },
  { name: "floorNumber", label: "Floor number", min: -5, max: 200 },
  { name: "totalFloors", label: "Total floors", min: 1, max: 200 },
  {
    name: "minimumLeaseMonths",
    label: "Minimum lease (months)",
    min: 1,
    max: 120,
  },
  { name: "depositMonths", label: "Deposit (months of rent)", min: 0, max: 36 },
] as const;

export function detailApplies(
  name: string,
  category?: string,
  listingType?: string,
) {
  if (name === "minimumLeaseMonths" || name === "depositMonths")
    return listingType === "RENT";
  if (
    [
      "condition",
      "furnishing",
      "livingRooms",
      "kitchens",
      "floorNumber",
      "totalFloors",
    ].includes(name)
  )
    return category !== "land";
  return true;
}
