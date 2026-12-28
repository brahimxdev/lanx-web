import { useMutation } from "@tanstack/react-query";
import { session } from "@/shared/api/session";
import type { Credentials } from "./domain/credentials-schema";

export const useSignIn = () =>
  useMutation({
    mutationFn: (body: Credentials) =>
      session.exchange(async ({ client }) => {
        const { data } = await client.POST("/api/v1/auth/sign-in", {
          body,
          credentials: "include",
        });
        return data;
      }),
    // It holds the password.
    gcTime: 0,
  });
