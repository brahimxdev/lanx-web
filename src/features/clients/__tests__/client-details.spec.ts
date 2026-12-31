import { describe, expect, it } from "vitest";
import { aClient } from "../../../../test/clients";
import { addressLines, personName, telHref } from "../domain/client-details";

describe("addressLines", () => {
  const client = aClient({
    addressLine1: "18 Pier Street",
    addressLine2: "Floor 2",
    city: "San Francisco",
    region: "California",
    postalCode: "94111",
    country: "US",
  });

  it("writes the address as lines", () => {
    expect(addressLines(client, "United States")).toEqual([
      "18 Pier Street",
      "Floor 2",
      "San Francisco, California 94111",
      "United States",
    ]);
  });

  it("shows the code while the country has no name", () => {
    expect(addressLines(client, null).at(-1)).toBe("US");
  });

  it("leaves no stray punctuation for missing parts", () => {
    expect(addressLines(aClient({ city: "Lagos", postalCode: "101241" }), null)).toEqual([
      "Lagos, 101241",
    ]);
    expect(addressLines(aClient({ region: "Lagos State" }), null)).toEqual(["Lagos State"]);
    expect(addressLines(aClient(), null)).toEqual([]);
  });
});

describe("telHref", () => {
  it.each([
    ["+1 415 555 0134", "tel:+14155550134"],
    ["(0803) 555-01.42", "tel:08035550142"],
  ])("links %s", (phone, href) => {
    expect(telHref(phone)).toBe(href);
  });

  it.each(["ask Dan", "555 0134 ext 2", "javascript:1", "12", "+()"])(
    "gives no link for %s",
    (phone) => {
      expect(telHref(phone)).toBeNull();
    },
  );
});

describe("personName", () => {
  it("names the person behind a company", () => {
    expect(personName(aClient({ firstName: "Daniel", lastName: "Reyes" }))).toBe("Daniel Reyes");
  });

  it("is null without a person, or when the title already is the person", () => {
    expect(personName(aClient())).toBeNull();
    expect(personName(aClient({ firstName: "Ada", displayName: "Ada" }))).toBeNull();
  });
});
