import { z } from "zod/mini";

export const codeSchema = z.string().check(z.regex(/^\d{6}$/, "Enter all 6 digits."));

export const WRONG_CODE =
  "This code is wrong or has expired. Check the latest email, or ask for a new code.";
