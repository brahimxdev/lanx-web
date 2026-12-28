import { z } from "zod/mini";
import { existingPasswordSchema } from "./credentials-schema";
import { newPasswordSchema } from "./sign-up-schema";

export const changePasswordSchema = z.object({
  currentPassword: existingPasswordSchema("Enter your current password."),
  newPassword: newPasswordSchema,
});

export type PasswordChange = z.infer<typeof changePasswordSchema>;
