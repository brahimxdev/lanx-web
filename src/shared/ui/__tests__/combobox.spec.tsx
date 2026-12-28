import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { Combobox, type ComboboxOption } from "../combobox";
import { Field } from "../field";

const ZONES = ["Africa/Lagos", "Europe/London", "Europe/Paris"].map((zone) => ({
  value: zone,
  label: zone,
}));
const PROFESSIONS = [
  { value: "designer", label: "Designer", group: "Creative" },
  { value: "writer", label: "Writer", group: "Creative" },
  { value: "developer", label: "Developer", group: "Technical" },
];

const setup = (options: readonly ComboboxOption[], initial: string | null = null) => {
  const onChange = vi.fn<(value: string | null) => void>();
  const Harness = () => {
    const [value, setValue] = useState(initial);
    return (
      <Field label="Choice" error="Choose one">
        <Combobox
          options={options}
          value={value}
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      </Field>
    );
  };
  render(<Harness />);
  return { input: screen.getByRole("combobox", { name: "Choice" }), onChange };
};

it("is connected to its field and shows the chosen label", () => {
  const { input } = setup(PROFESSIONS, "writer");

  expect(input).toHaveValue("Writer");
  expect(input).toBeInvalid();
  expect(input).toHaveAccessibleDescription("Choose one");
});

it("filters, counts and chooses by keyboard", async () => {
  const { input, onChange } = setup(ZONES);
  await userEvent.tab();
  expect(input).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  expect(await screen.findByRole("status")).toHaveTextContent("3 results");
  await userEvent.keyboard("euro");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("2 results"));
  await userEvent.keyboard("{ArrowDown}{Enter}");

  expect(onChange).toHaveBeenLastCalledWith("Europe/Paris");
  expect(input).toHaveValue("Europe/Paris");
  await waitFor(() => expect(screen.queryByRole("listbox")).not.toBeInTheDocument());
});

it("says when there is one result, or none", async () => {
  const { input } = setup(ZONES);
  await userEvent.type(input, "lagos");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("1 result"));
  await userEvent.type(input, "x");

  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("No results"));
});

it("shows groups, and counts what is inside them", async () => {
  const { input, onChange } = setup(PROFESSIONS);
  await userEvent.click(input);
  const creative = await screen.findByRole("group", { name: "Creative" });
  expect(within(creative).getAllByRole("option")).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent("3 results");
  await userEvent.type(input, "develop");
  await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("1 result"));
  await userEvent.click(screen.getByRole("option", { name: "Developer" }));

  expect(onChange).toHaveBeenLastCalledWith("developer");
});

it("gives null once the text is cleared", async () => {
  const { input, onChange } = setup(ZONES, "Africa/Lagos");
  await userEvent.clear(input);
  await userEvent.tab();

  expect(onChange).toHaveBeenLastCalledWith(null);
  expect(input).toHaveValue("");
});

it("goes back to the chosen label when the text matches nothing", async () => {
  const { input, onChange } = setup(ZONES, "Africa/Lagos");
  await userEvent.type(input, "zzz");
  await userEvent.keyboard("{Escape}");
  await userEvent.tab();

  await waitFor(() => expect(input).toHaveValue("Africa/Lagos"));
  expect(onChange).not.toHaveBeenCalledWith("zzz");
});
