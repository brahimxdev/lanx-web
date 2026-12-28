import { z } from "zod/mini";

export const codeSchema = z.string().check(z.regex(/^\d{6}$/, "Enter all 6 digits."));
