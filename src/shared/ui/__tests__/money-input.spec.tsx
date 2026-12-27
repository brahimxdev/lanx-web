import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MoneyInput } from "../money-input";

const setup = (minorUnits: number, initial: number | null = null) => {
  const onChange = vi.fn<(value: number | null, isValid: boolean) => void>();
  const Harness = () => {
    const [value, setValue] = useState(initial);
    return (
      <>
        <MoneyInput
          aria-label="Amount"
          value={value}
          minorUnits={minorUnits}
          onChange={(next, isValid) => {
            setValue(next);
            onChange(next, isValid);
          }}
        />
        <button type="button" onClick={() => setValue(5000)}>
          Set 5000
        </button>
      </>
    );
  };
  render(<Harness />);
  return { input: screen.getByRole("textbox", { name: "Amount" }), onChange };
};

describe("MoneyInput", () => {
  it.each([
    ["JPY", 0, "1500", 1500, "1,500"],
    ["USD", 2, "1200.5", 120_050, "1,200.50"],
    ["KWD", 3, "1.234", 1234, "1.234"],
    ["USD", 2, "12.", 1200, "12.00"],
    ["USD", 2, ".5", 50, "0.50"],
    ["USD", 2, "1,200", 120_000, "1,200.00"],
  ])("in %s with %i decimals reads %s", async (_code, minorUnits, typed, amount, shown) => {
    const { input, onChange } = setup(minorUnits);
    await userEvent.type(input, typed);
    expect(input).toHaveValue(typed);
    await userEvent.tab();

    expect(onChange).toHaveBeenLastCalledWith(amount, true);
    expect(input).toHaveValue(shown);
    expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  it.each([
    [2, "1.234"],
    [0, "1.5"],
    [2, "-5"],
    [2, "1,50"],
    [2, "."],
    [2, "abc"],
  ])("with %i decimals keeps and marks %s once the field is left", async (minorUnits, typed) => {
    const { input, onChange } = setup(minorUnits);
    await userEvent.type(input, typed);
    expect(input).not.toHaveAttribute("aria-invalid", "true");
    await userEvent.tab();

    expect(onChange).toHaveBeenLastCalledWith(null, false);
    expect(input).toHaveValue(typed);
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("reports an emptied field as valid and empty", async () => {
    const { input, onChange } = setup(2, 1000);
    expect(input).toHaveValue("10.00");
    await userEvent.clear(input);
    await userEvent.tab();

    expect(onChange).toHaveBeenLastCalledWith(null, true);
    expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  it("shows a value set from outside", async () => {
    const { input } = setup(2, 1000);
    await userEvent.click(screen.getByRole("button", { name: "Set 5000" }));

    expect(input).toHaveValue("50.00");
  });
});
