import type { Metadata } from "next";
import { APP_NAME, SITE_URL } from "@/constants/config";

/** Public canonical URLs and crawlable images for shared listing/profile links. */
export function socialMetadata({
  title,
  description,
  path,
  image,
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  const url = new URL(path, SITE_URL).href;
  const summary = description.replace(/\s+/g, " ").trim().slice(0, 200);
  let imageUrl: string | undefined;
  if (image) {
    try {
      const parsed = new URL(image, SITE_URL);
      if (["https:", "http:"].includes(parsed.protocol)) imageUrl = parsed.href;
    } catch {
      /* An invalid legacy image must not break the public page. */
    }
  }
  return {
    title: `${title} | ${APP_NAME}`,
    description: summary,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      title,
      description: summary,
      url,
      siteName: "Lumavok Real State",
      images: imageUrl ? [{ url: imageUrl, alt: title }] : [],
    },
    twitter: {
      card: imageUrl ? "summary_large_image" : "summary",
      title,
      description: summary,
      images: imageUrl ? [imageUrl] : [],
    },
  };
}
