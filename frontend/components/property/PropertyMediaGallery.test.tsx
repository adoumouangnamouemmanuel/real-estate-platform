import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { PropertyMedia } from "@/types";

import { PropertyMediaGallery } from "./PropertyMediaGallery";

const media: PropertyMedia[] = [
  { url: "https://example.test/one.jpg", publicId: "one", order: 0 },
  { url: "https://example.test/two.jpg", publicId: "two", order: 1 },
  { url: "https://example.test/three.jpg", publicId: "three", order: 2 },
];

describe("PropertyMediaGallery", () => {
  it("labels illustrative photographs rather than presenting them as property evidence", () => {
    render(
      <PropertyMediaGallery
        media={[{ ...media[0], publicId: "demo/house/photo" }]}
        title="Test Property"
      />,
    );
    expect(screen.getByText(/Illustrative demo photos/)).toBeInTheDocument();
  });
  it("shows labelled photo thumbnails in the expanded gallery", async () => {
    render(<PropertyMediaGallery media={media} title="Test Property" />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Show all photos" }));
    await screen.findByRole("dialog");

    expect(screen.getByLabelText("Photo 1 of 3")).toBeInTheDocument();
    expect(screen.getByLabelText("Photo 3 of 3")).toBeInTheDocument();
  });

  it("switches the displayed photo when a thumbnail is chosen", async () => {
    const user = userEvent.setup();
    render(<PropertyMediaGallery media={media} title="Test Property" />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Show all photos" }));
    await screen.findByRole("dialog");

    await user.click(screen.getByLabelText("Photo 2 of 3"));

    expect(screen.getByLabelText("Photo 2 of 3")).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.getByLabelText("Photo 1 of 3")).not.toHaveAttribute(
      "aria-current",
    );
  });

  /**
   * Focus and "currently showing" are different states, and before this fix the
   * thumbnails had `outline-none` with no focus replacement — so a keyboard user
   * arrowing along the strip saw nothing at all (WCAG 2.4.7). Active keeps the
   * solid border; focus adds the app-standard ring, which renders outside the
   * border box so a thumbnail that is both shows both.
   */
  it("gives thumbnails a focus ring that is distinct from the active-photo border", async () => {
    render(<PropertyMediaGallery media={media} title="Test Property" />);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Show all photos" }));
    await screen.findByRole("dialog");

    const active = screen.getByLabelText("Photo 1 of 3");
    const inactive = screen.getByLabelText("Photo 2 of 3");

    // Every thumbnail carries the focus ring, whether or not it is active.
    for (const thumb of [active, inactive]) {
      expect(thumb.className).toContain("focus-visible:ring-3");
      expect(thumb.className).toContain("focus-visible:ring-ring/50");
    }

    // The active state is carried by the border, so the two never collide.
    expect(active.className).toContain("border-primary");
    expect(inactive.className).toContain("border-transparent");
  });

  it("renders a placeholder rather than an empty frame when a property has no photos", () => {
    const { container } = render(
      <PropertyMediaGallery media={[]} title="Test Property" />,
    );

    expect(screen.queryByLabelText(/^Photo /)).not.toBeInTheDocument();
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("renders no thumbnail strip for a single-photo property", () => {
    render(<PropertyMediaGallery media={[media[0]]} title="Test Property" />);

    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });
});

it("opens the gallery, cycles actual photos with keyboard arrows, and closes with Escape", async () => {
  const user = userEvent.setup();
  render(<PropertyMediaGallery media={media} title="Test Property" />);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Show all photos" }));
  await screen.findByRole("dialog");
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Photo 1 of 3")).toBeInTheDocument();
  await user.keyboard("{ArrowRight}");
  expect(within(dialog).getByText("Photo 2 of 3")).toBeInTheDocument();
  expect(
    within(dialog).getByRole("img", { name: "Test Property — photo 2 of 3" }),
  ).toHaveAttribute(
    "src",
    expect.stringContaining(encodeURIComponent(media[1].url)),
  );
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(within(dialog).getByText("Photo 3 of 3")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
