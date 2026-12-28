import { useQuery } from "@tanstack/react-query";
import { type User, api, session } from "@/shared/api/session";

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
