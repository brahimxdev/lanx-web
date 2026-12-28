import type { FieldError } from "@/shared/api/api-error";

/** React Hook Form's nested errors as a flat list. An error for the whole form has the path "". */
export const fieldErrorsOf = (errors: object, parent = ""): readonly FieldError[] =>
  Object.entries(errors).flatMap(([key, error]: [string, unknown]) => {
    if (typeof error !== "object" || error === null) return [];
    const path = `${parent}${key}`;
    if ("type" in error && typeof error.type === "string") {
      const message = "message" in error && typeof error.message === "string" ? error.message : "";
      return [{ path, message }];
    }
    return fieldErrorsOf(error, `${path}.`);
  });
