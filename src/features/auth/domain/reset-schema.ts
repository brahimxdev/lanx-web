import { z } from "zod/mini";
import { codeSchema } from "./code-schema";
import { emailSchema } from "./credentials-schema";
import { newPasswordSchema } from "./sign-up-schema";

export const requestResetSchema = z.object({ email: emailSchema });

export const resetByCodeSchema = z.object({
  email: emailSchema,
  code: codeSchema,
  password: newPasswordSchema,
});

export const resetByLinkSchema = z.object({ password: newPasswordSchema });

export type ResetByCode = z.infer<typeof resetByCodeSchema>;
