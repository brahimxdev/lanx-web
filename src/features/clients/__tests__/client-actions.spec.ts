import { describe, expect, it } from "vitest";
import { actionsFor } from "../domain/client-actions";

describe("actionsFor", () => {
  it.each([
    ["active", ["edit", "archive"]],
    ["archived", ["edit", "restore"]],
  ] as const)("offers the actions of an %s client", (status, actions) => {
    expect(actionsFor({ status })).toEqual(actions);
  });
});
