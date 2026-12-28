import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

/** Shows what is saved, but keeps what was typed and isn't saved, also while a save was running. */
export const resetToSaved = <Input extends FieldValues, Output>(
  form: UseFormReturn<Input, unknown, Output>,
  saved: Input,
  sent?: Input,
) => {
  const typed = form.getValues();
  const unsaved = (Object.keys(saved) as Path<Input>[]).filter(
    (name) => form.getFieldState(name).isDirty && typed[name] !== sent?.[name],
  );
  form.reset(saved, { keepErrors: true, keepIsSubmitted: true });
  for (const name of unsaved) form.setValue(name, typed[name], { shouldDirty: true });
};
