import { useQuery } from "@tanstack/react-query";
import { api } from "./session";

const ONE_DAY = 24 * 60 * 60 * 1000;
const KEPT = { staleTime: ONE_DAY, gcTime: ONE_DAY } as const;

export const useCountries = () =>
  useQuery({
    queryKey: ["reference", "countries"],
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/reference/countries", { signal });
      return data.data;
    },
    ...KEPT,
  });

export const useProfessions = () =>
  useQuery({
    queryKey: ["reference", "professions"],
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/reference/professions", { signal });
      return data.data;
    },
    ...KEPT,
  });
