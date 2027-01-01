import { type MoneyCurrency, formatMoney } from "@/shared/lib/money";
import type { Proposal, ProposalProblem } from "./proposal";

export type ProposalAction = "edit" | "preview" | "send" | "delete" | "copyLink" | "revise";

/** The main action is last. */
export const actionsFor = ({
  status,
  revision,
  publicUrl,
}: Pick<Proposal, "status" | "revision" | "publicUrl">): readonly ProposalAction[] => {
  switch (status) {
    case "draft":
      return revision === 0 ? ["delete", "preview", "edit", "send"] : ["preview", "edit", "send"];
    case "sent":
      return publicUrl === null ? ["preview", "revise"] : ["preview", "revise", "copyLink"];
    case "declined":
    case "expired":
      return ["preview", "revise"];
    case "accepted":
      return ["preview"];
  }
};

const wordsFor = (
  problem: ProposalProblem,
  { problems, scheduleTarget, scheduleTotal }: Proposal,
  currency: MoneyCurrency,
): string | null => {
  const hasNoMilestones = problems.includes("no_milestones");
  switch (problem) {
    case "no_line_items":
      return "Add at least one line item.";
    case "no_milestones":
      if (scheduleTarget > 0) return "Add a payment schedule.";
      return problems.includes("no_line_items")
        ? null
        : "Add a price. The total before tax can't be zero.";
    case "fixed_needs_one_milestone":
      return hasNoMilestones ? null : "Add exactly one payment, or switch to milestones.";
    case "schedule_mismatch":
      return hasNoMilestones
        ? null
        : `Make the milestones add up to ${formatMoney(scheduleTarget, currency)}. They add up to ${formatMoney(scheduleTotal, currency)} now.`;
    case "valid_until_past":
      return "Choose a later “Valid until” date. This one has passed.";
  }
};

export const problemWords = (proposal: Proposal, currency: MoneyCurrency): readonly string[] =>
  proposal.problems
    .map((problem) => wordsFor(problem, proposal, currency))
    .filter((words) => words !== null);

/** The link stops working at `expiresAt`, a while before the API marks the proposal expired. */
export const isLapsed = (
  { status, expiresAt }: Pick<Proposal, "status" | "expiresAt">,
  now: Date,
): boolean => status === "sent" && expiresAt !== null && new Date(expiresAt) <= now;
