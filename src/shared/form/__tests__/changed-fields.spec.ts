import { expect, it } from "vitest";
import { changedFields } from "../changed-fields";

it("keeps only the changed fields", () => {
  expect(changedFields({ name: "Ada", city: "Lagos" }, { name: true })).toEqual({ name: "Ada" });
  expect(changedFields({ name: "Ada", city: "Lagos" }, { name: false })).toEqual({});
});

it.each(["", "  "])("sends blank text (%j) as null", (blank) => {
  expect(changedFields({ name: blank }, { name: true })).toEqual({ name: null });
});

it("keeps zero, false and null", () => {
  const values = { count: 0, isOpen: false, code: null };

  expect(changedFields(values, { count: true, isOpen: true, code: true })).toEqual(values);
});

it("keeps a whole nested value when part of it changed", () => {
  const values = { items: [{ title: "A" }, { title: "B" }], tags: ["x"] };

  expect(
    changedFields(values, { items: [{ title: false }, { title: true }], tags: [false] }),
  ).toEqual({ items: values.items });
});
