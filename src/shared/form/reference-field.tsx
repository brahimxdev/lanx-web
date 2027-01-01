import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { type Control, Controller, type FieldPathByValue, type FieldValues } from "react-hook-form";
import type { useCountries } from "@/shared/api/reference";
import { Button } from "@/shared/ui/button";
import { Combobox, type ComboboxOption } from "@/shared/ui/combobox";
import { Field } from "@/shared/ui/field";

type Country = NonNullable<ReturnType<typeof useCountries>["data"]>[number];

export const toCountryOption = ({ code, name }: Country): ComboboxOption => ({
  value: code,
  label: name,
});

interface ReferenceFieldProps<Input extends FieldValues, Output, Item> {
  readonly label: string;
  readonly name: FieldPathByValue<Input, string | null>;
  readonly control: Control<Input, unknown, Output>;
  readonly list: UseQueryResult<readonly Item[]>;
  readonly toOption: (item: Item) => ComboboxOption;
  readonly error: string | undefined;
  readonly onChange?: (value: string | null) => void;
}

export const ReferenceField = <Input extends FieldValues, Output, Item>({
  label,
  name,
  control,
  list: { data, isError, isFetching, refetch },
  toOption,
  error,
  onChange,
}: ReferenceFieldProps<Input, Output, Item>) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasTriedAgain = useRef(false);
  const options = useMemo(() => data?.map(toOption) ?? [], [data, toOption]);
  const isLoaded = data !== undefined;
  const hasFailed = isError && !isLoaded;

  // "Try again" goes away with the focus on it.
  useEffect(() => {
    if (isLoaded && hasTriedAgain.current) inputRef.current?.focus();
  }, [isLoaded]);

  return (
    <Field
      label={label}
      error={error}
      {...(hasFailed && {
        description: "Couldn’t load the list.",
        action: (
          <Button
            variant="ghost"
            aria-label={`Try again to load the list for ${label}`}
            disabled={isFetching}
            focusableWhenDisabled
            onClick={() => {
              hasTriedAgain.current = true;
              void refetch();
            }}
            className="text-link px-0 hover:bg-transparent hover:underline data-disabled:opacity-50"
          >
            Try again
          </Button>
        ),
      })}
    >
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Combobox
            ref={(input) => {
              field.ref(input);
              inputRef.current = input;
            }}
            // A bare code would show until its label is here.
            value={isLoaded || hasFailed ? field.value : null}
            onBlur={field.onBlur}
            onChange={(value) => {
              field.onChange(value);
              onChange?.(value);
            }}
            options={options}
            disabled={!isLoaded}
            {...(!isLoaded && !hasFailed && { placeholder: "Loading…" })}
          />
        )}
      />
    </Field>
  );
};
