import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROPERTY_CATEGORIES } from "@/constants/categories";
import catalog from "@/public/demo/property-photos/manifest.json";
import {
  buildPropertyMedia,
  getCategoryImageUrl,
  HERO_IMAGES,
  hasDemoPhotos,
} from "./demoImagery";

describe("bundled demo photography", () => {
  it("has unique, intact WebP files for every recorded photo", () => {
    expect(new Set(catalog.assets.map((a) => a.photoId)).size).toBe(
      catalog.assets.length,
    );
    for (const asset of catalog.assets) {
      const bytes = readFileSync(
        path.join(process.cwd(), "public", asset.path),
      );
      expect(bytes.toString("ascii", 0, 4)).toBe("RIFF");
      expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(
        asset.sha256,
      );
      expect(bytes.length).toBe(asset.bytes);
    }
  });
  it("uses category-matched bundled images without duplicated gallery photos", () => {
    for (const category of PROPERTY_CATEGORIES) {
      const allowed = new Set(
        catalog.assets
          .filter((a) => a.category === category.value)
          .map((a) => a.path),
      );
      expect(allowed.size).toBeGreaterThanOrEqual(2);
      for (let seed = 0; seed < 8; seed++) {
        const media = buildPropertyMedia(category.value, seed, 10);
        expect(new Set(media.map((m) => m.url)).size).toBe(media.length);
        expect(media.every((m) => allowed.has(m.url))).toBe(true);
      }
      expect(allowed.has(getCategoryImageUrl(category.value))).toBe(true);
    }
    expect(
      HERO_IMAGES.every((image) =>
        catalog.assets.some((asset) => asset.path === image.src),
      ),
    ).toBe(true);
  });
  it("recognizes illustrative media without labelling real uploads as demo photos", () => {
    expect(hasDemoPhotos(buildPropertyMedia("house", 0))).toBe(true);
    expect(
      hasDemoPhotos([
        {
          url: "/demo/property-photos/test.webp",
          publicId: "demo/house/test",
          order: 0,
        },
      ]),
    ).toBe(true);
    expect(
      hasDemoPhotos([
        {
          url: "https://storage.example.test/real.webp",
          publicId: "owned-upload.webp",
          order: 0,
        },
      ]),
    ).toBe(false);
  });
});
