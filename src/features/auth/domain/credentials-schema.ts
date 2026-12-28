import { z } from "zod/mini";

export const emailSchema = z
  .string()
  .check(
    z.trim(),
    z.toLowerCase(),
    z.minLength(1, "Enter your email."),
    z.maxLength(254, "Use at most 254 characters."),
    z.email("Enter a valid email, such as ada@example.com."),
  );

export const existingPasswordSchema = (whenEmpty: string) =>
  z.string().check(
    z.minLength(1, whenEmpty),
    z.refine((password) => Array.from(password).length <= 128, "Use at most 128 characters."),
  );

export const credentialsSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema("Enter your password."),
});

export type Credentials = z.infer<typeof credentialsSchema>;
