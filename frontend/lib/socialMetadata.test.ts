import { describe, it, expect } from "vitest";
import { socialMetadata } from "./socialMetadata";

describe("public share metadata", () => {
  it("provides the canonical listing and its real cover photo", () => {
    const metadata = socialMetadata({
      title: "Family home",
      description: "A home\n with space.",
      path: "/properties/family-home",
      image: "https://example.test/cover.webp",
    });
    expect(metadata.alternates?.canonical).toBe(
      "https://apparts.lumavok.com/properties/family-home",
    );
    expect(metadata.openGraph).toMatchObject({
      title: "Family home",
      description: "A home with space.",
      images: [{ url: "https://example.test/cover.webp", alt: "Family home" }],
    });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });
  it("does not invent an image or accept non-web image schemes", () => {
    const metadata = socialMetadata({
      title: "Land",
      description: "Details",
      path: "/properties/land",
      image: "javascript:alert(1)",
    });
    expect(metadata.openGraph).toMatchObject({ images: [] });
    expect(metadata.twitter).toMatchObject({ card: "summary" });
  });
});
