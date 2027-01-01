import { describe, expect, it } from "vitest";
import { aProposal } from "../../../../test/proposals";
import { actionsFor, isLapsed, problemWords } from "../domain/proposal-actions";

const USD = { code: "USD", minorUnits: 2 };
const JPY = { code: "JPY", minorUnits: 0 };
const LINK = "https://app.test/p/proposals/token";

describe("actionsFor", () => {
  it.each([
    ["draft", 0, null, ["delete", "preview", "edit", "send"]],
    ["draft", 1, null, ["preview", "edit", "send"]],
    ["sent", 1, LINK, ["preview", "revise", "copyLink"]],
    ["sent", 1, null, ["preview", "revise"]],
    ["declined", 1, LINK, ["preview", "revise"]],
    ["expired", 1, LINK, ["preview", "revise"]],
    ["accepted", 1, LINK, ["preview"]],
  ] as const)("for %s at revision %i with the link %s", (status, revision, publicUrl, actions) => {
    expect(actionsFor({ status, revision, publicUrl })).toEqual(actions);
  });
});

describe("problemWords", () => {
  const [line] = aProposal().lineItems;
  const [payment] = aProposal().milestones;
  if (!line || !payment) throw new Error("aProposal() needs a line and a payment");

  it("says nothing when the proposal can be sent", () => {
    expect(problemWords(aProposal(), USD)).toEqual([]);
  });

  it("asks only for a line item when there is nothing yet", () => {
    const proposal = aProposal({ lineItems: [], milestones: [] });
    expect(proposal.problems).toEqual([
      "no_line_items",
      "no_milestones",
      "fixed_needs_one_milestone",
    ]);
    expect(problemWords(proposal, USD)).toEqual(["Add at least one line item."]);
  });

  it("asks for a schedule when there is a price", () => {
    const proposal = aProposal({ milestones: [] });
    expect(proposal.problems).toEqual([
      "no_milestones",
      "fixed_needs_one_milestone",
      "schedule_mismatch",
    ]);
    expect(problemWords(proposal, USD)).toEqual(["Add a payment schedule."]);
  });

  it("asks for a price when the total before tax is zero", () => {
    const proposal = aProposal({ lineItems: [{ ...line, unitAmount: 0 }], milestones: [] });
    expect(problemWords(proposal, USD)).toEqual([
      "Add a price. The total before tax can't be zero.",
    ]);
  });

  it("asks for one payment when a fixed price has two", () => {
    const half = { ...payment, amount: 90_000 };
    const proposal = aProposal({ milestones: [half, { ...half, id: "milestone-2" }] });
    expect(problemWords(proposal, USD)).toEqual([
      "Add exactly one payment, or switch to milestones.",
    ]);
  });

  it.each([
    [USD, "Make the milestones add up to $1,800.00. They add up to $1,500.00 now."],
    [JPY, "Make the milestones add up to ¥180,000. They add up to ¥150,000 now."],
  ])("gives both sums of a mismatch in $code", (currency, words) => {
    const proposal = aProposal({ milestones: [{ ...payment, amount: 150_000 }] });
    expect(problemWords(proposal, currency)).toEqual([words]);
  });

  it("asks for a later date", () => {
    expect(problemWords(aProposal({ validUntilOn: "2020-01-01" }), USD)).toEqual([
      "Choose a later “Valid until” date. This one has passed.",
    ]);
  });
});

describe("isLapsed", () => {
  const expiresAt = "2027-01-10T23:00:00.000Z";

  it.each([
    ["2027-01-10T22:59:59.999Z", false],
    ["2027-01-10T23:00:00.000Z", true],
    ["2027-01-11T09:00:00.000Z", true],
  ])("at %s is %s", (now, lapsed) => {
    expect(isLapsed({ status: "sent", expiresAt }, new Date(now))).toBe(lapsed);
  });

  it("is never true without a date", () => {
    expect(isLapsed({ status: "sent", expiresAt: null }, new Date())).toBe(false);
  });

  it.each(["draft", "accepted", "declined", "expired"] as const)(
    "is never true of %s",
    (status) => {
      expect(isLapsed({ status, expiresAt }, new Date("2028-01-01"))).toBe(false);
    },
  );
});
