const NEUTRAL = "bg-status-neutral text-status-neutral-foreground";
const ACTIVE = "bg-status-active text-status-active-foreground";
const SUCCESS = "bg-status-success text-status-success-foreground";
const DANGER = "bg-status-danger text-status-danger-foreground";
const WARNING = "bg-status-warning text-status-warning-foreground";

const STATUSES = {
  draft: { label: "Draft", colour: NEUTRAL },
  archived: { label: "Archived", colour: NEUTRAL },
  void: { label: "Void", colour: NEUTRAL },
  sent: { label: "Sent", colour: ACTIVE },
  active: { label: "Active", colour: ACTIVE },
  accepted: { label: "Accepted", colour: SUCCESS },
  signed: { label: "Signed", colour: SUCCESS },
  completed: { label: "Completed", colour: SUCCESS },
  declined: { label: "Declined", colour: DANGER },
  expired: { label: "Expired", colour: WARNING },
  overdue: { label: "Overdue", colour: WARNING },
} as const;

export type BadgeStatus = keyof typeof STATUSES;

export const StatusBadge = ({ status }: { readonly status: BadgeStatus }) => {
  const { label, colour } = STATUSES[status];
  return (
    <span
      className={`${colour} inline-flex rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap`}
    >
      {label}
    </span>
  );
};
