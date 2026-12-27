import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { type BadgeStatus, StatusBadge } from "../status-badge";

it.each<[BadgeStatus, string, string]>([
  ["draft", "Draft", "neutral"],
  ["archived", "Archived", "neutral"],
  ["void", "Void", "neutral"],
  ["sent", "Sent", "active"],
  ["active", "Active", "active"],
  ["accepted", "Accepted", "success"],
  ["signed", "Signed", "success"],
  ["completed", "Completed", "success"],
  ["declined", "Declined", "danger"],
  ["expired", "Expired", "warning"],
  ["overdue", "Overdue", "warning"],
])("shows %s as %s in the %s colours", (status, label, colour) => {
  render(<StatusBadge status={status} />);

  expect(screen.getByText(label)).toHaveClass(
    `bg-status-${colour}`,
    `text-status-${colour}-foreground`,
  );
});
