import { getServerUi } from "@/lib/server-locale";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PropertyDetailView } from "@/components/property/PropertyDetailView";
import { APP_NAME } from "@/constants/config";
import { propertyService } from "@/services";
import { socialMetadata } from "@/lib/socialMetadata";

interface PropertyDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: PropertyDetailPageProps): Promise<Metadata> {
  const ui = await getServerUi();
  const { slug } = await params;

  try {
    const property = await propertyService.getPropertyBySlug(slug);
    return socialMetadata({
      title: property.title,
      description: property.description,
      path: `/properties/${encodeURIComponent(property.slug)}`,
      image: property.media[0]?.url,
    });
  } catch {
    return { title: ui("Property not found") + " | " + APP_NAME };
  }
}

export default async function PropertyDetailPage({
  params,
}: PropertyDetailPageProps) {
  const { slug } = await params;

  const property = await propertyService
    .getPropertyBySlug(slug)
    .catch(() => notFound());

  const relatedProperties =
    await propertyService.getRelatedProperties(property);

  return (
    <PropertyDetailView
      property={property}
      relatedProperties={relatedProperties}
    />
  );
}
