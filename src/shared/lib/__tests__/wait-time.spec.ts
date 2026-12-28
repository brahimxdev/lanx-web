import { expect, it } from "vitest";
import { formatWait } from "../wait-time";

it.each([
  [0, "1 second"],
  [1, "1 second"],
  [30, "30 seconds"],
  [59.2, "1 minute"],
  [60, "1 minute"],
  [61, "2 minutes"],
  [300, "5 minutes"],
])("%d seconds is %s", (seconds, text) => {
  expect(formatWait(seconds)).toBe(text);
});
