"use client";
import { useQuery } from "@tanstack/react-query";
import { locationService } from "@/services/location.service";

export function useLocations() {
  return useQuery({
    queryKey: ["locations"],
    queryFn: ({ signal }) => locationService.getLocations(signal),
    staleTime: 300000,
  });
}
