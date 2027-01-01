import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { Field } from "../field";
import { Select } from "../select";

const OPTIONS = (
  <>
    <option value="on_completion">On completion</option>
    <option value="on_due_date">On due date</option>
  </>
);

it("gets its label, description and error from its field", () => {
  render(
    <Field label="Invoice" description="When to send it" error="Choose one.">
      <Select defaultValue="on_due_date">{OPTIONS}</Select>
    </Field>,
  );
  const select = screen.getByRole("combobox", { name: "Invoice" });

  expect(select.tagName).toBe("SELECT");
  expect(select).toHaveDisplayValue("On due date");
  expect(select).toBeInvalid();
  expect(select).toHaveAccessibleDescription(/When to send it.*Choose one\./);
});

it("reports the choice, and follows its value", async () => {
  const onChange = vi.fn<(value: string) => void>();
  const show = (value: string) => (
    <Field label="Invoice">
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {OPTIONS}
      </Select>
    </Field>
  );
  const { rerender } = render(show("on_completion"));
  const select = screen.getByRole("combobox", { name: "Invoice" });
  await userEvent.selectOptions(select, "On due date");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("on_due_date");
  rerender(show("on_due_date"));

  expect(select).toHaveDisplayValue("On due date");
});
