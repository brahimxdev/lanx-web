import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { DateInput } from "../date-input";
import { Field } from "../field";

const setup = (initial: string | null = null) => {
  const onChange = vi.fn<(value: string | null, isValid: boolean) => void>();
  const Harness = () => {
    const [value, setValue] = useState(initial);
    return (
      <Field label="Valid until" description="Optional" error="Enter a full date.">
        <DateInput
          value={value}
          onChange={(next, isValid) => {
            setValue(next);
            onChange(next, isValid);
          }}
        />
      </Field>
    );
  };
  render(<Harness />);
  return { input: screen.getByLabelText<HTMLInputElement>("Valid until"), onChange };
};

// jsdom never sets badInput, as a browser does for a half-filled date.
const setHalfFilled = (input: HTMLInputElement, badInput: boolean) =>
  Object.defineProperty(input, "validity", { configurable: true, value: { badInput } });

it("gets its label, description and error from its field", () => {
  const { input } = setup("2027-01-31");

  expect(input).toHaveAttribute("type", "date");
  expect(input).toHaveAttribute("max", "9999-12-31");
  expect(input).toHaveValue("2027-01-31");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription(/Optional.*Enter a full date\./);
});

it("reports a full date, and a cleared one as null", () => {
  const { input, onChange } = setup();
  fireEvent.change(input, { target: { value: "2027-01-31" } });
  expect(onChange).toHaveBeenLastCalledWith("2027-01-31", true);
  fireEvent.change(input, { target: { value: "" } });

  expect(onChange).toHaveBeenLastCalledWith(null, true);
});

it("reports a full date that loses a part as invalid at once", () => {
  const { input, onChange } = setup("2027-01-31");
  setHalfFilled(input, true);
  fireEvent.change(input, { target: { value: "" } });

  expect(onChange).toHaveBeenLastCalledWith(null, false);
});

it("reports a half-filled date when the field is left, and again once it is cleared", async () => {
  const { input, onChange } = setup();
  await userEvent.click(input);
  setHalfFilled(input, true);
  await userEvent.tab();
  expect(onChange).toHaveBeenLastCalledWith(null, false);
  await userEvent.click(input);
  setHalfFilled(input, false);
  await userEvent.tab();

  expect(onChange).toHaveBeenLastCalledWith(null, true);
});

it("reports nothing when the field is only passed through", async () => {
  const { onChange } = setup("2027-01-31");
  await userEvent.tab();
  await userEvent.tab();

  expect(onChange).not.toHaveBeenCalled();
});
