import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useIdempotencyKey } from "../idempotency";

const setup = () => renderHook(() => useIdempotencyKey());

describe("useIdempotencyKey", () => {
  it("keeps the key for the same body, across renders", () => {
    const { result, rerender } = setup();
    const first = result.current.keyFor({ title: "Brand refresh" });
    rerender();

    expect(result.current.keyFor({ title: "Brand refresh" })).toBe(first);
  });

  it("gives a changed body a new key", () => {
    const { result } = setup();

    expect(result.current.keyFor({ title: "A" })).not.toBe(result.current.keyFor({ title: "B" }));
  });

  it("keeps the key for an action with no body", () => {
    const { result } = setup();

    expect(result.current.keyFor(undefined)).toBe(result.current.keyFor(undefined));
  });

  it("gives a new key after a reset", () => {
    const { result } = setup();
    const first = result.current.keyFor({ title: "A" });
    result.current.reset();

    expect(result.current.keyFor({ title: "A" })).not.toBe(first);
  });
});
