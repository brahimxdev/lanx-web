import { describe, expect, it } from "vitest";
import { type Address, addressLines } from "../address";

const anAddress = (given: Partial<Address> = {}): Address => ({
  line1: null,
  line2: null,
  city: null,
  region: null,
  postalCode: null,
  country: null,
  ...given,
});

describe("addressLines", () => {
  const address = anAddress({
    line1: "18 Pier Street",
    line2: "Floor 2",
    city: "San Francisco",
    region: "California",
    postalCode: "94111",
    country: "US",
  });

  it("writes the address as lines", () => {
    expect(addressLines(address, "United States")).toEqual([
      "18 Pier Street",
      "Floor 2",
      "San Francisco, California 94111",
      "United States",
    ]);
  });

  it("shows the code while the country has no name", () => {
    expect(addressLines(address, null).at(-1)).toBe("US");
  });

  it("leaves no stray punctuation for missing parts", () => {
    expect(addressLines(anAddress({ city: "Lagos", postalCode: "101241" }), null)).toEqual([
      "Lagos, 101241",
    ]);
    expect(addressLines(anAddress({ region: "Lagos State" }), null)).toEqual(["Lagos State"]);
    expect(addressLines(anAddress(), null)).toEqual([]);
  });
});
