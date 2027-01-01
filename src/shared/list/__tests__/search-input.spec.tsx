import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SearchInput } from "..";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const wait = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const setup = (initial = "") => {
  const onSearch = vi.fn<(text: string) => void>();
  // A new callback each time, as a page gives.
  const at = (value: string) => (
    <SearchInput label="Search items" value={value} onSearch={(text) => onSearch(text)} />
  );
  const { rerender } = render(at(initial));
  const input = screen.getByRole<HTMLInputElement>("searchbox", { name: "Search items" });
  return {
    input,
    onSearch,
    type: (text: string) => {
      for (const letter of text) {
        fireEvent.change(input, { target: { value: input.value + letter } });
      }
    },
    pressEnter: () => fireEvent.keyDown(input, { key: "Enter" }),
    comesBack: (value: string) => rerender(at(value)),
  };
};

it("searches once, 300 ms after the last key", () => {
  const { onSearch, type } = setup();
  type("harbour");
  wait(299);
  expect(onSearch).not.toHaveBeenCalled();
  wait(1);

  expect(onSearch).toHaveBeenCalledExactlyOnceWith("harbour");
});

it("searches at once on Enter, and not again after the wait", () => {
  const { onSearch, type, pressEnter } = setup();
  type("harbour");
  pressEnter();
  expect(onSearch).toHaveBeenCalledExactlyOnceWith("harbour");
  wait(1000);
  pressEnter();

  expect(onSearch).toHaveBeenCalledOnce();
});

it("doesn't search on the Enter that ends a composition", () => {
  const { input, onSearch, type } = setup();
  type("ha");
  fireEvent.keyDown(input, { key: "Enter", isComposing: true });

  expect(onSearch).not.toHaveBeenCalled();
});

it("keeps waiting when the page renders again", () => {
  const { onSearch, comesBack, type } = setup();
  type("ha");
  wait(200);
  comesBack("");
  wait(100);

  expect(onSearch).toHaveBeenCalledExactlyOnceWith("ha");
});

it("follows a change from outside, and drops the waiting search", () => {
  const { input, onSearch, comesBack, type } = setup("harbour");
  type(" co");
  comesBack("fennel");
  expect(input).toHaveValue("fennel");
  wait(1000);

  expect(onSearch).not.toHaveBeenCalled();
});

it("follows Back to a search it sent before", () => {
  const { input, comesBack, type, pressEnter } = setup();
  type("ha");
  pressEnter();
  comesBack("ha");
  type("rbour");
  pressEnter();
  comesBack("harbour");
  comesBack("ha");

  expect(input).toHaveValue("ha");
});

it("keeps newer typing when its own searches come back late", () => {
  const { input, onSearch, comesBack, type, pressEnter } = setup();
  type("ha");
  pressEnter();
  type("rb");
  pressEnter();
  type("our");
  comesBack("ha");
  expect(input).toHaveValue("harbour");
  comesBack("harb");
  expect(input).toHaveValue("harbour");
  wait(300);

  expect(onSearch).toHaveBeenLastCalledWith("harbour");
});

it("sends trimmed text, and keeps the space while typing goes on", () => {
  const { input, onSearch, comesBack, type } = setup();
  type("harbour ");
  wait(300);
  expect(onSearch).toHaveBeenCalledExactlyOnceWith("harbour");
  comesBack("harbour");
  type("co");

  expect(input).toHaveValue("harbour co");
});

it("doesn't search for spaces alone", () => {
  const { onSearch, type } = setup();
  type("   ");
  wait(300);

  expect(onSearch).not.toHaveBeenCalled();
});

it("searches for nothing once cleared", () => {
  const { input, onSearch } = setup("harbour");
  fireEvent.change(input, { target: { value: "" } });
  wait(300);

  expect(onSearch).toHaveBeenCalledExactlyOnceWith("");
});

it("takes at most 100 characters", async () => {
  vi.useRealTimers();
  const { input } = setup();
  await userEvent.click(input);
  await userEvent.paste("a".repeat(120));

  expect(input).toHaveValue("a".repeat(100));
});

it("gives its box to the page, to focus", () => {
  const box = createRef<HTMLInputElement>();
  render(<SearchInput ref={box} label="Search items" value="" onSearch={() => undefined} />);

  expect(box.current).toBe(screen.getByRole("searchbox", { name: "Search items" }));
});
