import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Field } from "../field";
import { Input } from "../input";
import { MoneyInput } from "../money-input";

it("connects the label, description and error to the input", () => {
  render(
    <Field label="Email" description="For sign-in" error="Enter an email address">
      <Input />
    </Field>,
  );
  const input = screen.getByRole("textbox", { name: "Email" });

  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription(/For sign-in.*Enter an email address/);
  expect(screen.getByRole("alert")).toHaveTextContent("Enter an email address");
});

it("leaves a valid field unmarked, also around a money input", () => {
  render(
    <Field label="Discount">
      <MoneyInput value={null} minorUnits={2} onChange={() => undefined} />
    </Field>,
  );

  expect(screen.getByRole("textbox", { name: "Discount" })).toBeValid();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
