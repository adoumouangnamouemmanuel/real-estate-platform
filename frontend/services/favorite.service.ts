import { api } from "@/lib/api";
import type { ApiResponse } from "@/types";

export interface FavoritesState {
  ids: string[];
  countDeltas: Record<string, number>;
}

/**
 * Saved-properties seam. Reads/writes through the backend's
 * `GET /favorites` and `POST /favorites/:propertyId` endpoints.
 */
export const favoriteService = {
  getState: (): Promise<FavoritesState> =>
    api
      .get<ApiResponse<FavoritesState>>("/favorites")
      .then((res) => res.data.data),

  toggleFavorite: (
    propertyId: string,
    saved: boolean,
  ): Promise<FavoritesState> =>
    api
      .put<ApiResponse<FavoritesState>>(`/favorites/${propertyId}`, { saved })
      .then((res) => res.data.data),
};
