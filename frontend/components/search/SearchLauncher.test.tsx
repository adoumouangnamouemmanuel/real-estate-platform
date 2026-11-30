import { beforeEach, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchLauncher } from "./SearchLauncher";
import { renderWithQueryClient } from "@/test/renderWithQueryClient";
import { locationService } from "@/services/location.service";
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/services/location.service", () => ({
  locationService: { getLocations: vi.fn() },
}));
beforeEach(() => {
  push.mockReset();
  vi.mocked(locationService.getLocations)
    .mockReset()
    .mockResolvedValue([
      {
        id: "city-1",
        name: "Accra",
        districts: [{ id: "district-1", name: "East Legon" }],
      },
    ]);
});
it("loads locations only after opening and searches with the selected neighborhood and price range", async () => {
  const user = userEvent.setup();
  renderWithQueryClient(<SearchLauncher />);
  expect(locationService.getLocations).not.toHaveBeenCalled();
  await user.click(
    screen.getByRole("button", { name: "Open property search" }),
  );
  const field = screen.getByLabelText(
    "Search by city, neighborhood, or property name",
  );
  await user.type(field, "East");
  await user.click(await screen.findByRole("button", { name: /East Legon/ }));
  expect(field).toHaveValue("East Legon");
  await user.selectOptions(screen.getByLabelText("Listing type"), "SALE");
  await user.selectOptions(screen.getByLabelText("Property type"), "house");
  await user.type(screen.getByLabelText("Min price"), "100");
  await user.type(screen.getByLabelText("Max price"), "500");
  await user.click(screen.getByRole("button", { name: "Search" }));
  expect(push).toHaveBeenCalledWith(
    "/search?q=East%20Legon&listingType=SALE&category=house&minPrice=100&maxPrice=500",
  );
  await waitFor(() =>
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
  );
});
it("keeps an invalid price range visible without navigating", async () => {
  const user = userEvent.setup();
  renderWithQueryClient(
    <SearchLauncher initialFilters={{ minPrice: 500, maxPrice: 100 }} />,
  );
  await user.click(
    screen.getByRole("button", { name: "Open property search" }),
  );
  await user.click(screen.getByRole("button", { name: "Search" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Maximum price must be greater than or equal to minimum price.",
  );
  expect(push).not.toHaveBeenCalled();
});
it("supports a keyword search when location suggestions fail", async () => {
  vi.mocked(locationService.getLocations).mockRejectedValue(
    new Error("Offline"),
  );
  const user = userEvent.setup();
  renderWithQueryClient(<SearchLauncher />);
  await user.click(
    screen.getByRole("button", { name: "Open property search" }),
  );
  expect(
    await screen.findByText(/Location suggestions are unavailable/),
  ).toBeInTheDocument();
  await user.type(
    screen.getByLabelText("Search by city, neighborhood, or property name"),
    "Garden apartment",
  );
  await user.click(screen.getByRole("button", { name: "Search" }));
  expect(push).toHaveBeenCalledWith("/search?q=Garden%20apartment");
});

it("localizes a negative price error without relying on native browser messages", async () => {
  document.cookie = "lumavok-language=fr; Path=/";
  localStorage.setItem("preferred-language", "fr");
  const user = userEvent.setup();
  renderWithQueryClient(<SearchLauncher initialFilters={{ minPrice: -1 }} />);
  await user.click(
    screen.getByRole("button", { name: "Ouvrir la recherche immobilière" }),
  );
  await user.click(screen.getByRole("button", { name: "Rechercher" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Saisissez un prix valide supérieur ou égal à zéro.",
  );
  expect(push).not.toHaveBeenCalled();
});
