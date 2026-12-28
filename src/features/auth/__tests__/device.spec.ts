import { expect, it } from "vitest";
import { type Device, currentFirst, deviceActionFor } from "../domain/device";

it.each([
  [true, null],
  [false, "sign-out"],
])("with current %s the action is %s", (current, action) => {
  expect(deviceActionFor({ current })).toBe(action);
});

it("puts the current device first and keeps the order of the others", () => {
  const device = (id: string, current = false) => ({ id, current }) as Device;
  const devices = [device("a"), device("b"), device("c", true), device("d")];

  expect(currentFirst(devices).map(({ id }) => id)).toEqual(["c", "a", "b", "d"]);
});
