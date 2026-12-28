import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { Field } from "../field";
import { PasswordInput } from "../password-input";

const setup = () => {
  const onSubmit = vi.fn<(event: { preventDefault: () => void }) => void>((event) =>
    event.preventDefault(),
  );
  render(
    <form onSubmit={onSubmit}>
      <Field label="Password" error="Too short">
        <PasswordInput autoComplete="current-password" />
      </Field>
    </form>,
  );
  return { onSubmit, input: screen.getByLabelText<HTMLInputElement>("Password") };
};

it("shows and hides the password without sending the form", async () => {
  const { input, onSubmit } = setup();
  expect(input).toHaveAttribute("type", "password");
  expect(input).toHaveAttribute("autocomplete", "current-password");
  expect(input).toHaveAccessibleDescription("Too short");
  await userEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(input).toHaveAttribute("type", "text");
  await userEvent.click(screen.getByRole("button", { name: "Hide password" }));

  expect(input).toHaveAttribute("type", "password");
  expect(onSubmit).not.toHaveBeenCalled();
});

it("keeps the focus and the cursor", async () => {
  const { input } = setup();
  await userEvent.type(input, "secret");
  input.setSelectionRange(2, 4);
  await userEvent.click(screen.getByRole("button", { name: "Show password" }));

  expect(input).toHaveFocus();
  expect([input.selectionStart, input.selectionEnd]).toEqual([2, 4]);
});
