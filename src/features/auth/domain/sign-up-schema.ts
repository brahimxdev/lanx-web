import { z } from "zod/mini";
import { emailSchema } from "./credentials-schema";

const lengthOf = (password: string) => Array.from(password).length;

export const newPasswordSchema = z.string().check(
  z.refine((password) => lengthOf(password) >= 10, "Use at least 10 characters."),
  z.refine((password) => lengthOf(password) <= 128, "Use at most 128 characters."),
);

export const signUpSchema = z.object({
  firstName: z
    .string()
    .check(
      z.trim(),
      z.minLength(1, "Enter your first name."),
      z.maxLength(100, "Use at most 100 characters."),
    ),
  lastName: z.pipe(
    z.string().check(z.trim(), z.maxLength(100, "Use at most 100 characters.")),
    z.transform((name) => (name === "" ? null : name)),
  ),
  email: emailSchema,
  password: newPasswordSchema,
});

export type SignUpDetails = z.infer<typeof signUpSchema>;
