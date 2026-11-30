"use client";
import { useAuthStore } from "@/store/authStore";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { favoriteService, type FavoritesState } from "@/services";

const favoritesKey = (userId: string | undefined) =>
  ["favorites", userId] as const;

export function useFavoritesState() {
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: favoritesKey(userId),
    enabled: authenticated,
    queryFn: favoriteService.getState,
    staleTime: 30000,
  });
}

export function useIsFavorited(propertyId: string): boolean {
  const { data } = useFavoritesState();
  return data?.ids.includes(propertyId) ?? false;
}

export function useFavoriteCount(
  propertyId: string,
  baselineCount = 0,
): number {
  const { data } = useFavoritesState();
  return baselineCount + (data?.countDeltas[propertyId] ?? 0);
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  const key = favoritesKey(userId);

  return useMutation({
    mutationFn: (propertyId: string) =>
      favoriteService.toggleFavorite(
        propertyId,
        queryClient
          .getQueryData<FavoritesState>(key)
          ?.ids.includes(propertyId) ?? false,
      ),
    onMutate: async (propertyId: string) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<FavoritesState>(key);

      const ids = new Set(previous?.ids ?? []);
      const willFavorite = !ids.has(propertyId);
      if (willFavorite) ids.add(propertyId);
      else ids.delete(propertyId);

      const countDeltas = { ...(previous?.countDeltas ?? {}) };
      countDeltas[propertyId] =
        (countDeltas[propertyId] ?? 0) + (willFavorite ? 1 : -1);

      queryClient.setQueryData<FavoritesState>(key, {
        ids: [...ids],
        countDeltas,
      });

      return { previous };
    },
    onError: (_error, _propertyId, context) => {
      queryClient.setQueryData(
        key,
        context?.previous ?? { ids: [], countDeltas: {} },
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
