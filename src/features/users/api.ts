import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { paths } from "@/shared/api/schema";
import { type User, api, session } from "@/shared/api/session";
import type { BusinessChanges } from "./domain/business-schema";

export const currentUserKey = ["me"] as const;

/** Asks again whenever this tab gets the focus, until the email is verified. */
export const useCurrentUser = (user: User) =>
  useQuery({
    queryKey: currentUserKey,
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/me", { signal });
      session.updateUser(data);
      return data;
    },
    initialData: user,
    staleTime: Infinity,
    enabled: !user.emailVerified,
    refetchOnWindowFocus: "always",
  });

export type ProfileChanges =
  paths["/api/v1/me"]["patch"]["requestBody"]["content"]["application/json"];

export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // One at a time: each answer is the whole user, so an older one would undo a newer change.
    scope: { id: "me" },
    mutationFn: async (body: ProfileChanges) => {
      const { data } = await api.PATCH("/api/v1/me", { body });
      await queryClient.cancelQueries({ queryKey: currentUserKey, exact: true });
      session.updateUser(data);
      return data;
    },
  });
};

const businessKey = [...currentUserKey, "business"] as const;

export const useBusinessProfile = () =>
  useQuery({
    queryKey: businessKey,
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/me/business", { signal });
      return data;
    },
  });

export const useUpdateBusiness = () => {
  const queryClient = useQueryClient();
  return useMutation({
    // One at a time, as for the user: the logo is saved apart from the form.
    scope: { id: "business" },
    mutationFn: async (body: BusinessChanges) => {
      const { data } = await api.PATCH("/api/v1/me/business", { body });
      await queryClient.cancelQueries({ queryKey: businessKey });
      queryClient.setQueryData(businessKey, data);
      return data;
    },
  });
};
