import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PropertySpecifications } from "./PropertySpecifications";
describe("public property specifications", () => {
  it("omits empty or inapplicable optional sections", () => {
    const { container, rerender } = render(
      <PropertySpecifications details={{ additional: [] }} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(
      <PropertySpecifications
        category="land"
        listingType="SALE"
        details={{ furnishing: "FURNISHED", depositMonths: 3 }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });
  it("renders known fields and meaningful zero values without inventing missing specifications", () => {
    render(
      <PropertySpecifications
        category="house"
        listingType="RENT"
        details={{
          furnishing: "FURNISHED",
          floorNumber: 0,
          additional: [{ label: "Courtyard", value: "250 m²" }],
        }}
      />,
    );
    expect(screen.getByText("Fully furnished")).toBeInTheDocument();
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("250 m²")).toBeInTheDocument();
    expect(screen.queryByText("Water supply")).not.toBeInTheDocument();
  });
  it("treats custom specification text as text rather than HTML", () => {
    const text = "<img src=x onerror=alert(1)>";
    const { container } = render(
      <PropertySpecifications
        details={{ additional: [{ label: "Custom detail", value: text }] }}
      />,
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(container.querySelector("img")).toBeNull();
  });
});
