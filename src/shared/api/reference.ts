import { useQuery } from "@tanstack/react-query";
import { publicApi } from "./public-api";
import type { paths } from "./schema";

export type Currency =
  paths["/api/v1/reference/currencies"]["get"]["responses"][200]["content"]["application/json"]["data"][number];

const ONE_DAY = 24 * 60 * 60 * 1000;
const KEPT = { staleTime: ONE_DAY, gcTime: ONE_DAY } as const;

export const useCountries = () =>
  useQuery({
    queryKey: ["reference", "countries"],
    queryFn: async ({ signal }) => {
      const { data } = await publicApi.GET("/api/v1/reference/countries", { signal });
      return data.data;
    },
    ...KEPT,
  });

export const useProfessions = () =>
  useQuery({
    queryKey: ["reference", "professions"],
    queryFn: async ({ signal }) => {
      const { data } = await publicApi.GET("/api/v1/reference/professions", { signal });
      return data.data;
    },
    ...KEPT,
  });

export const useCurrencies = () =>
  useQuery({
    queryKey: ["reference", "currencies"],
    queryFn: async ({ signal }): Promise<readonly Currency[]> => {
      const { data } = await publicApi.GET("/api/v1/reference/currencies", { signal });
      return data.data;
    },
    ...KEPT,
  });
