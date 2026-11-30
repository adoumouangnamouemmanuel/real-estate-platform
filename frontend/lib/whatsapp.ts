import { api } from "@/lib/api";
import type { ApiResponse } from "@/types";
import { APP_NAME } from "@/constants/config";
import type { ListingType } from "@/types";

export interface WhatsAppLinkResponse {
  deeplink: string;
}

/** Pre-filled WhatsApp message template — see docs/ARCHITECTURE.md §8. */
export function buildWhatsAppMessage(property: {
  title: string;
  city: string;
  listingType: ListingType;
}): string {
  const action = property.listingType === "SALE" ? "purchase" : "rent";
  return (
    `Hi, I'm interested in the ${action} of your property: ` +
    `"${property.title}" in ${property.city}, listed on ${APP_NAME}. ` +
    `Can we discuss the details?`
  );
}

/** General (not property-specific) inquiry message for a developer's profile page. */
export function buildDeveloperWhatsAppMessage(developer: {
  name: string;
}): string {
  return `Hi, I'd like to know more about listings from ${developer.name} on ${APP_NAME}.`;
}

export async function getWhatsAppLink(
  endpoint: string,
): Promise<WhatsAppLinkResponse> {
  const response = await api.get<ApiResponse<WhatsAppLinkResponse>>(endpoint);
  const link = response.data.data.deeplink;
  if (!/^https:\/\/wa\.me\/[1-9]\d{7,14}\?/.test(link))
    throw new Error("Invalid contact link");
  return { deeplink: link };
}
