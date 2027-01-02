import type { Ref } from "react";
import type { Currency } from "@/shared/api/reference";
import { cn } from "@/shared/lib/cn";
import { formatDateOnly } from "@/shared/lib/dates";
import { formatMoney } from "@/shared/lib/money";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusBadge } from "@/shared/ui/status-badge";
import type { ProposalListItem } from "../domain/proposal";

const PANEL = "border-border bg-card rounded-panel border";
const HEAD = "text-muted-foreground px-3 text-left font-normal first:pl-6 last:pr-6 max-md:hidden";
const CELL = "text-muted-foreground px-3 first:pl-6 last:pr-6 max-md:hidden";
const TOTAL = "text-foreground text-right text-base font-medium tabular-nums wrap-anywhere";

interface ProposalRowProps {
  readonly proposal: ProposalListItem;
  readonly currency: Currency | undefined;
}

const ProposalRow = ({ proposal, currency }: ProposalRowProps) => {
  // Without the currency's decimals, any amount could be wrong.
  const total = currency ? formatMoney(proposal.total, currency) : proposal.currency;
  return (
    <tr className="border-border border-t max-md:first:border-t-0 md:h-18">
      <td className={cn(CELL, "truncate")}>{proposal.number}</td>
      <td className="px-4 py-3.5 md:px-3 md:py-3">
        <p
          data-row-title
          tabIndex={-1}
          className="text-foreground truncate text-base font-semibold"
        >
          {proposal.title}
        </p>
        <p className="text-muted-foreground truncate">{proposal.clientName}</p>
        <div className="mt-1 flex items-center justify-between gap-3 md:hidden">
          <StatusBadge status={proposal.status} />
          <span className={cn(TOTAL, "min-w-0")}>{total}</span>
        </div>
      </td>
      <td className={CELL}>
        <StatusBadge status={proposal.status} />
      </td>
      <td className={cn(CELL, "whitespace-nowrap")}>
        {proposal.validUntilOn === null ? "Not set" : formatDateOnly(proposal.validUntilOn)}
      </td>
      <td className={cn(CELL, TOTAL, "text-sm xl:text-base")}>{total}</td>
    </tr>
  );
};

interface ProposalTableProps {
  readonly proposals: readonly ProposalListItem[];
  readonly currencies: readonly Currency[];
  readonly isStale: boolean;
  readonly ref: Ref<HTMLTableElement>;
}

export const ProposalTable = ({ proposals, currencies, isStale, ref }: ProposalTableProps) => (
  <div className={PANEL}>
    <table
      ref={ref}
      aria-label="Proposals"
      aria-busy={isStale}
      className={cn("w-full table-fixed text-sm transition-opacity", isStale && "opacity-50")}
    >
      <thead>
        <tr className="md:h-11">
          <th scope="col" className={cn(HEAD, "w-30")}>
            Number
          </th>
          <th scope="col" className="text-muted-foreground px-3 text-left font-normal max-md:p-0">
            <span className="max-md:sr-only">Proposal</span>
          </th>
          <th scope="col" className={cn(HEAD, "w-27 xl:w-30")}>
            Status
          </th>
          <th scope="col" className={cn(HEAD, "w-28 xl:w-32")}>
            Valid until
          </th>
          <th scope="col" className={cn(HEAD, "w-44 text-right xl:w-60")}>
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {proposals.map((proposal) => (
          <ProposalRow
            key={proposal.id}
            proposal={proposal}
            currency={currencies.find(({ code }) => code === proposal.currency)}
          />
        ))}
      </tbody>
    </table>
  </div>
);

export const ProposalTableSkeleton = () => (
  <div className={cn(PANEL, "divide-border divide-y")}>
    <output className="sr-only">Loading</output>
    <div className="hidden h-11 md:block" />
    {[1, 2, 3, 4, 5].map((row) => (
      <div key={row} className="flex h-26 flex-col justify-center gap-1 px-4 md:h-18 md:px-6">
        <Skeleton className="w-56 max-w-full" />
        <Skeleton className="w-40" />
      </div>
    ))}
  </div>
);
