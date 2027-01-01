import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Field } from "../field";
import { Textarea } from "../textarea";

it("is connected to its field, as an input is", () => {
  render(
    <Field label="Notes" description="Only for you" error="Too long">
      <Textarea defaultValue={"One\nTwo"} />
    </Field>,
  );
  const notes = screen.getByRole("textbox", { name: "Notes" });

  expect(notes.tagName).toBe("TEXTAREA");
  expect(notes).toHaveValue("One\nTwo");
  expect(notes).toBeInvalid();
  expect(notes).toHaveAccessibleDescription(/Only for you.*Too long/);
});

it("is five lines high unless told otherwise", () => {
  const { rerender } = render(<Textarea />);
  expect(screen.getByRole("textbox")).toHaveAttribute("rows", "5");
  rerender(<Textarea rows={8} />);

  expect(screen.getByRole("textbox")).toHaveAttribute("rows", "8");
});
