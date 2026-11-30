import type { PropertyCategory } from "@/constants/categories";
import type { PropertyMedia } from "@/types";
import demoPhotos from "@/public/demo/property-photos/manifest.json";

/** Bundled illustrative photographs; these do not depict the listed addresses. */
function categoryPhotoIds(category: PropertyCategory): string[] {
  const ids = demoPhotos.assets
    .filter((asset) => asset.category === category)
    .map((asset) => asset.photoId);
  if (ids.length === 0)
    throw new Error("Missing bundled demo category photographs");
  return ids;
}
function demoImageUrl(photoId: string): string {
  return "/demo/property-photos/" + photoId + ".webp";
}
export function hasDemoPhotos(media: PropertyMedia[]): boolean {
  return media.some((item) => /^(demo|mock)\//.test(item.publicId));
}

export function buildPropertyMedia(
  category: PropertyCategory,
  seed: number,
  count = 2,
): PropertyMedia[] {
  const pool = categoryPhotoIds(category);
  // Never repeat the same photo twice in one listing's gallery — a pool
  // smaller than `count` (e.g. land's single verified photo) yields fewer
  // media items instead of an identical thumbnail sitting next to itself.
  const effectiveCount = Math.min(count, pool.length);
  return Array.from({ length: effectiveCount }, (_, index) => {
    const photoId = pool[(seed + index) % pool.length];
    return {
      url: demoImageUrl(photoId),
      publicId: `mock/${category}/${photoId}`,
      order: index,
    };
  });
}

/** One representative demo photo per category — used by the homepage's "Explore by Category" cards. */
export function getCategoryImageUrl(category: PropertyCategory): string {
  return demoImageUrl(categoryPhotoIds(category)[0]);
}

/** The homepage hero's full-bleed background photo — same demo/mock provenance as every other image here. */
export const HERO_IMAGE_URL = demoImageUrl("1600585154340-be6161a56a0c");

/**
 * The homepage hero's cinematic crossfade rotation — one verified photo per
 * category (reusing ids already inspected in the bundled manifest,
 * never new ones) so the opening moment previews the range of what's on the
 * platform rather than looping a single frame.
 */
export const HERO_IMAGES: { src: string; alt: string }[] = [
  { src: HERO_IMAGE_URL, alt: "" },
  { src: demoImageUrl(categoryPhotoIds("apartment")[0]), alt: "" },
  { src: demoImageUrl(categoryPhotoIds("land")[0]), alt: "" },
  { src: demoImageUrl(categoryPhotoIds("commercial")[1]), alt: "" },
];
