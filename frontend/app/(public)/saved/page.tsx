import { getServerUi } from "@/lib/server-locale";

import { SavedPropertiesView } from "@/components/property/SavedPropertiesView";
import { APP_NAME } from "@/constants/config";

export async function generateMetadata() {
  const ui = await getServerUi();
  return {
    title: ui("Saved Properties") + " | " + APP_NAME,
    description: ui("The property listings you've saved."),
  };
}

/**
 * No `searchParams`, unlike /properties and /search: this list isn't filtered or
 * paginated — it's whatever this browser has saved, which is a short list by
 * nature. Kept a Server Component wrapper for metadata only; the view is a
 * Client Component because favourites live in localStorage.
 */
export default function SavedPropertiesPage() {
  return <SavedPropertiesView />;
}
