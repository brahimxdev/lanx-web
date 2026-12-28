import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Controller } from "react-hook-form";
import { expect, it } from "vitest";
import { z } from "zod/mini";
import { ApiError, type FieldError } from "@/shared/api/api-error";
import { Combobox } from "@/shared/ui/combobox";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { ErrorSummary } from "../error-summary";
import { FormError } from "../form-error";
import { SubmitButton } from "../submit-button";
import { useApiForm } from "../use-api-form";

const schema = z.object({
  country: z.nullable(z.string()).check(z.refine((value) => value !== null, "Choose one.")),
  address: z.object({ city: z.string().check(z.minLength(1, "Enter a city.")) }),
});
const COUNTRIES = [{ value: "NG", label: "Nigeria" }];

const TestForm = ({ fieldErrors = [] }: { readonly fieldErrors?: readonly FieldError[] }) => {
  const apiForm = useApiForm({
    schema,
    defaultValues: { country: fieldErrors.length > 0 ? "NG" : null, address: { city: "" } },
    hasSummary: true,
    onSubmit: () =>
      Promise.reject(
        new ApiError({
          status: 422,
          code: "VALIDATION_FAILED",
          message: "",
          requestId: null,
          retryAfterSeconds: null,
          fieldErrors,
          problems: [],
        }),
      ),
  });
  const { control, register, formState } = apiForm.form;
  return (
    <form {...apiForm.formProps}>
      <ErrorSummary form={apiForm} labels={{ "address.city": "City", country: "Country" }} />
      <Field label="City" error={formState.errors.address?.city?.message}>
        <Input {...register("address.city")} />
      </Field>
      <Controller
        control={control}
        name="country"
        render={({ field: { ref, value, onChange, onBlur }, fieldState }) => (
          <Field label="Country" error={fieldState.error?.message}>
            <Combobox
              ref={ref}
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              options={COUNTRIES}
            />
          </Field>
        )}
      />
      <FormError form={apiForm} />
      <SubmitButton isPending={apiForm.isPending}>Save</SubmitButton>
    </form>
  );
};

const save = () => userEvent.click(screen.getByRole("button", { name: "Save" }));
const summary = () => screen.findByRole("region", { name: "Check these details" });

it("takes the focus and leads to each invalid field, in page order", async () => {
  render(<TestForm />);
  expect(screen.queryByRole("region")).not.toBeInTheDocument();
  await save();

  await waitFor(async () => expect(await summary()).toHaveFocus());
  const links = within(await summary()).getAllByRole("button");
  expect(links.map((link) => link.textContent)).toEqual([
    "City: Enter a city.",
    "Country: Choose one.",
  ]);

  await userEvent.click(screen.getByRole("button", { name: "City: Enter a city." }));
  expect(screen.getByRole("textbox", { name: "City" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Country: Choose one." }));
  expect(screen.getByRole("combobox", { name: "Country" })).toHaveFocus();
});

it("lists a server error with an unknown path once, without a link", async () => {
  render(
    <TestForm
      fieldErrors={[
        { path: "address.city", message: "Too long" },
        { path: "timezone", message: "Unknown timezone" },
      ]}
    />,
  );
  await userEvent.type(screen.getByRole("textbox", { name: "City" }), "Lagos");
  await save();

  await waitFor(async () => expect(await summary()).toHaveFocus());
  expect(within(await summary()).getAllByRole("button")).toHaveLength(1);
  expect(screen.getAllByText("Unknown timezone")).toHaveLength(1);
});

it("goes once everything is corrected", async () => {
  render(<TestForm fieldErrors={[{ path: "address.city", message: "Too long" }]} />);
  await save();
  await summary();
  await userEvent.type(screen.getByRole("textbox", { name: "City" }), "Lagos");

  await waitFor(() => expect(screen.queryByRole("region")).not.toBeInTheDocument());
});

it("lists a validation error for a field that isn't on the page, without a link", async () => {
  const HiddenForm = () => {
    const apiForm = useApiForm({
      schema: z.object({
        city: z.string().check(z.minLength(1, "Enter a city.")),
        hidden: z.string().check(z.minLength(1, "Enter the hidden one.")),
      }),
      defaultValues: { city: "", hidden: "" },
      hasSummary: true,
      onSubmit: () => Promise.resolve(),
    });
    const { register, formState } = apiForm.form;
    return (
      <form {...apiForm.formProps}>
        <ErrorSummary form={apiForm} labels={{ city: "City", hidden: "Hidden" }} />
        <Field label="City" error={formState.errors.city?.message}>
          <Input {...register("city")} />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton isPending={apiForm.isPending}>Save</SubmitButton>
      </form>
    );
  };
  render(<HiddenForm />);
  await save();

  await waitFor(async () => expect(await summary()).toHaveFocus());
  const links = within(await summary()).getAllByRole("button");
  expect(links.map((link) => link.textContent)).toEqual(["City: Enter a city."]);
  expect(screen.getAllByText("Hidden: Enter the hidden one.")).toHaveLength(1);
});
