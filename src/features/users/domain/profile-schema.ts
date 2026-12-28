import { z } from "zod/mini";

export const profileSchema = z.object({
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
  // Null when the combobox is cleared.
  timezone: z.pipe(
    z.nullable(z.string()),
    z.string("Choose a timezone.").check(z.maxLength(64, "Choose a timezone.")),
  ),
});

export type ProfileFields = z.input<typeof profileSchema>;
