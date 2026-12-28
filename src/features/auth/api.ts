import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { currentUserKey } from "@/features/users";
import { ApiError } from "@/shared/api/api-error";
import { api, session } from "@/shared/api/session";
import type { PasswordChange } from "./domain/change-password-schema";
import type { Credentials } from "./domain/credentials-schema";
import type { Device } from "./domain/device";
import type { ResetByCode } from "./domain/reset-schema";
import type { SignUpDetails } from "./domain/sign-up-schema";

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

const isTimezoneRefused = (error: unknown): boolean =>
  error instanceof ApiError &&
  error.code === "VALIDATION_FAILED" &&
  error.fieldErrors.some(({ path }) => path === "timezone");

export const useSignUp = () =>
  useMutation({
    mutationFn: async (details: SignUpDetails) => {
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      try {
        await api.POST("/api/v1/auth/sign-up", {
          body: { ...details, ...(timezone && { timezone }) },
        });
      } catch (error) {
        if (!isTimezoneRefused(error)) throw error;
        await api.POST("/api/v1/auth/sign-up", { body: details });
      }
    },
    // It holds the password.
    gcTime: 0,
  });

export const useVerifyLink = () =>
  useMutation({
    mutationFn: async (token: string) => {
      const { data } = await api.POST("/api/v1/auth/email/verify", { body: { token } });
      session.updateUser(data);
      await session.load();
    },
    gcTime: 0,
  });

export const useVerifyCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const { data } = await api.POST("/api/v1/auth/email/verify-code", { body: { code } });
      // An answer from before the code was accepted would undo the update.
      await queryClient.cancelQueries({ queryKey: currentUserKey, exact: true });
      session.updateUser(data);
    },
    gcTime: 0,
  });
};

export const useResendCode = () =>
  useMutation({
    mutationFn: async () => {
      try {
        await api.POST("/api/v1/auth/email/verification");
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "AUTH_EMAIL_ALREADY_VERIFIED") {
          throw error;
        }
        const { data } = await api.GET("/api/v1/me");
        session.updateUser(data);
      }
    },
  });

export const useRequestReset = () =>
  useMutation({
    mutationFn: async (email: string) => {
      await api.POST("/api/v1/auth/password-reset/request", { body: { email } });
    },
  });

/** A reset ends every session, this browser's too. */
const endSession = async () => {
  if (session.getState().status !== "signed-in") return;
  // The password is changed even if this can't reach the API.
  await session.refresh().catch(() => undefined);
};

export const useResetByCode = () =>
  useMutation({
    mutationFn: async (body: ResetByCode) => {
      await api.POST("/api/v1/auth/password-reset/confirm-code", { body });
      await endSession();
    },
    // It holds the password.
    gcTime: 0,
  });

export const useResetByLink = () =>
  useMutation({
    mutationFn: async (body: { readonly token: string; readonly password: string }) => {
      await api.POST("/api/v1/auth/password-reset/confirm", { body });
      await endSession();
    },
    // It holds the password.
    gcTime: 0,
  });

const devicesKey = ["auth", "sessions"] as const;

export const useDevices = () =>
  useQuery({
    queryKey: devicesKey,
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/auth/sessions", { signal });
      return data.data;
    },
  });

export const useChangePassword = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PasswordChange) =>
      session.exchange(async ({ client, token }) => {
        const { data } = await client.POST("/api/v1/auth/password", {
          body,
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
        return data;
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: devicesKey });
    },
    // It holds both passwords.
    gcTime: 0,
  });
};

const useKeepDevices = () => {
  const queryClient = useQueryClient();
  return async (isKept: (device: Device) => boolean) => {
    // A list asked for before the sign-out would bring the device back.
    await queryClient.cancelQueries({ queryKey: devicesKey });
    queryClient.setQueryData<Device[]>(devicesKey, (devices) => devices?.filter(isKept));
    void queryClient.invalidateQueries({ queryKey: devicesKey });
  };
};

export const useSignOutDevice = () => {
  const keepDevices = useKeepDevices();
  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await api.DELETE("/api/v1/auth/sessions/{id}", { params: { path: { id } } });
      } catch (error) {
        // Already signed out.
        if (!(error instanceof ApiError) || error.code !== "NOT_FOUND") throw error;
      }
      await keepDevices((device) => device.id !== id);
    },
  });
};

export const useSignOutOthers = () => {
  const keepDevices = useKeepDevices();
  return useMutation({
    mutationFn: async () => {
      await api.POST("/api/v1/auth/sessions/revoke-others");
      await keepDevices(({ current }) => current);
    },
  });
};
