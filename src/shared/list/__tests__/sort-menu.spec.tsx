import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { type Choice, SortMenu } from "..";

type Sort = "name" | "-name" | "newest";

const CHOICES: readonly Choice<Sort>[] = [
  { value: "name", label: "Name A–Z" },
  { value: "-name", label: "Name Z–A" },
  { value: "newest", label: "Newest" },
];

const setup = () => {
  const onChange = vi.fn<(value: Sort) => void>();
  const Harness = () => {
    const [current, setCurrent] = useState<Sort>("name");
    return (
      <SortMenu
        choices={CHOICES}
        current={current}
        onChange={(value) => {
          setCurrent(value);
          onChange(value);
        }}
      />
    );
  };
  render(<Harness />);
  return { button: screen.getByRole("button", { name: /^Sort:\s*Name A–Z$/ }), onChange };
};

it("marks the current choice", async () => {
  const { button } = setup();
  await userEvent.click(button);

  expect(await screen.findByRole("menuitemradio", { name: "Name A–Z" })).toBeChecked();
  expect(screen.getAllByRole("menuitemradio", { checked: false })).toHaveLength(2);
});

it("changes by keyboard, then closes and gives the focus back", async () => {
  const { button, onChange } = setup();
  await userEvent.tab();
  expect(button).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await waitFor(() =>
    expect(screen.getByRole("menuitemradio", { name: "Name A–Z" })).toHaveFocus(),
  );
  await userEvent.keyboard("{ArrowDown}");
  await waitFor(() =>
    expect(screen.getByRole("menuitemradio", { name: "Name Z–A" })).toHaveFocus(),
  );
  await userEvent.keyboard("{Enter}");

  expect(onChange).toHaveBeenCalledExactlyOnceWith("-name");
  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  expect(button).toHaveAccessibleName(/^Sort:\s*Name Z–A$/);
  await waitFor(() => expect(button).toHaveFocus());
});

it("closes on Escape without a change", async () => {
  const { button, onChange } = setup();
  await userEvent.click(button);
  await screen.findByRole("menu");
  await userEvent.keyboard("{Escape}");

  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  expect(onChange).not.toHaveBeenCalled();
});
