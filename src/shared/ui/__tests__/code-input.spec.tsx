import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { CodeInput } from "../code-input";
import { Field } from "../field";

const setup = (initial = "") => {
  const onComplete = vi.fn<(value: string) => void>();
  const Harness = () => {
    const [value, setValue] = useState(initial);
    return (
      <>
        <Field label="Code" error="Wrong code">
          <CodeInput value={value} onChange={setValue} onComplete={onComplete} />
        </Field>
        <button type="button" onClick={() => setValue("")}>
          Empty
        </button>
      </>
    );
  };
  const { unmount } = render(<Harness />);
  const boxes = screen.getAllByRole<HTMLInputElement>("textbox");
  return { boxes, onComplete, unmount, digits: () => boxes.map((box) => box.value).join("") };
};

const pasteAt = async (box: HTMLElement | undefined, text: string) => {
  box?.focus();
  await userEvent.paste(text);
};

it("has six labelled boxes that take a code from the phone", () => {
  const { boxes } = setup();

  expect(boxes).toHaveLength(6);
  expect(screen.getByRole("textbox", { name: /Code/ })).toBe(boxes[0]);
  expect(boxes[0]).toHaveAttribute("autocomplete", "one-time-code");
  expect(boxes[0]).toHaveAttribute("inputmode", "numeric");
  expect(boxes[0]).toBeInvalid();
  expect(boxes[2]).toHaveAccessibleName("Digit 3 of 6");
});

it("moves on as digits are typed, and reports the last", async () => {
  const { boxes, digits, onComplete } = setup();
  await userEvent.click(boxes[0] as HTMLElement);
  await userEvent.keyboard("4x07912");

  expect(digits()).toBe("407912");
  expect(onComplete).toHaveBeenCalledExactlyOnceWith("407912");
});

it.each([
  ["empty", ""],
  ["partly filled", "12"],
  ["full", "111111"],
])("takes a pasted code in any box when %s", async (_name, initial) => {
  for (const index of [0, 1, 2, 3, 4, 5]) {
    const { boxes, digits, onComplete, unmount } = setup(initial);
    await pasteAt(boxes[index], " 407 912\n");

    expect(digits()).toBe("407912");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("407912");
    unmount();
  }
});

it("ignores a paste without digits", async () => {
  const { boxes, digits, onComplete } = setup("12");
  await pasteAt(boxes[2], "hello");

  expect(digits()).toBe("12");
  expect(onComplete).not.toHaveBeenCalled();
});

it("can be emptied from outside", async () => {
  const { digits } = setup("407912");
  await userEvent.click(screen.getByRole("button", { name: "Empty" }));

  expect(digits()).toBe("");
});
