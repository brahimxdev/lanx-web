import { http, HttpResponse } from "msw";
import type { paths } from "@/shared/api/schema";
import { problem } from "@/shared/api/session/__tests__/support";
import { applyRateBps, lineAmount, sumMinor } from "@/shared/lib/money";
import { API_URL, server } from "./server";

type Proposals = paths["/api/v1/proposals"];
type Proposal =
  paths["/api/v1/proposals/{id}"]["get"]["responses"][200]["content"]["application/json"];
type ListItem = Proposals["get"]["responses"][200]["content"]["application/json"]["data"][number];
type Activity =
  paths["/api/v1/proposals/{id}/activity"]["get"]["responses"][200]["content"]["application/json"]["data"][number];
type NewBody = Proposals["post"]["requestBody"]["content"]["application/json"];
type Body = Partial<NewBody>;

export const PROPOSALS = `${API_URL}/api/v1/proposals`;
export const CLIENT_ID = "3f0c8f0e-6d5a-4c0b-9a55-0d8f6c1b2a01";

const problemsOf = (proposal: Proposal): Proposal["problems"] => {
  const { lineItems, milestones, billingType, validUntilOn } = proposal;
  const today = new Date().toISOString().slice(0, 10);
  return [
    ...(lineItems.length === 0 ? (["no_line_items"] as const) : []),
    ...(milestones.length === 0 ? (["no_milestones"] as const) : []),
    ...(billingType === "fixed" && milestones.length !== 1
      ? (["fixed_needs_one_milestone"] as const)
      : []),
    ...(proposal.scheduleTotal === proposal.scheduleTarget ? [] : (["schedule_mismatch"] as const)),
    ...(validUntilOn !== null && validUntilOn < today ? (["valid_until_past"] as const) : []),
  ];
};

const workedOut = (proposal: Proposal): Proposal => {
  const lineItems = proposal.lineItems.map((line) => ({
    ...line,
    amount: lineAmount(line.unitAmount, line.quantity),
  }));
  const subtotal = sumMinor(lineItems.map(({ amount }) => amount));
  const scheduleTarget = sumMinor([subtotal, -proposal.discount]);
  const tax = applyRateBps(scheduleTarget, proposal.taxRateBps);
  const saved = {
    ...proposal,
    lineItems,
    subtotal,
    scheduleTarget,
    tax,
    total: sumMinor([scheduleTarget, tax]),
    scheduleTotal: sumMinor(proposal.milestones.map(({ amount }) => amount)),
  };
  return { ...saved, problems: problemsOf(saved) };
};

const BLANK: Proposal = {
  id: "proposal-1",
  number: "PRO-0001",
  status: "draft",
  revision: 0,
  clientId: CLIENT_ID,
  title: "Website redesign",
  summary: null,
  terms: null,
  currency: "USD",
  billingType: "fixed",
  lineItems: [],
  milestones: [],
  subtotal: 0,
  discount: 0,
  taxRateBps: 0,
  tax: 0,
  total: 0,
  scheduleTarget: 0,
  scheduleTotal: 0,
  validUntilOn: null,
  expiresAt: null,
  problems: [],
  publicUrl: null,
  sentAt: null,
  viewedAt: null,
  acceptedAt: null,
  acceptedByName: null,
  declinedAt: null,
  declineReason: null,
  expiredAt: null,
  createdAt: "2026-12-12T09:00:00.000Z",
  updatedAt: "2026-12-12T09:00:00.000Z",
};

/** Ready to send. Totals and problems are worked out, unless they are given. */
export const aProposal = (given: Partial<Proposal> = {}): Proposal => ({
  ...workedOut({
    ...BLANK,
    lineItems: [
      { id: "line-1", description: "Design", quantity: 12, unitAmount: 15_000, amount: 180_000 },
    ],
    milestones: [
      {
        id: "milestone-1",
        title: "Full payment",
        description: null,
        amount: 180_000,
        dueOn: null,
        invoiceTrigger: "on_completion",
      },
    ],
    ...given,
  }),
  ...given,
});

const withBody = (proposal: Proposal, { lineItems, milestones, ...fields }: Body): Proposal =>
  workedOut({
    ...proposal,
    ...fields,
    lineItems:
      lineItems?.map((line) => ({ ...line, id: crypto.randomUUID(), amount: 0 })) ??
      proposal.lineItems,
    milestones:
      milestones?.map((milestone) => ({
        ...milestone,
        id: crypto.randomUUID(),
        description: milestone.description ?? null,
        dueOn: milestone.dueOn ?? null,
        invoiceTrigger: milestone.invoiceTrigger ?? "on_completion",
      })) ?? proposal.milestones,
  });

const listItemOf = (proposal: Proposal, clientName: string): ListItem => ({
  id: proposal.id,
  number: proposal.number,
  status: proposal.status,
  clientId: proposal.clientId,
  clientName,
  title: proposal.title,
  currency: proposal.currency,
  total: proposal.total,
  validUntilOn: proposal.validUntilOn,
  sentAt: proposal.sentAt,
  acceptedAt: proposal.acceptedAt,
  createdAt: proposal.createdAt,
  updatedAt: proposal.updatedAt,
});

const notFound = () => problem(404, "NOT_FOUND");
const invalidState = () => problem(409, "PROPOSAL_INVALID_STATE");

interface Sent {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly idempotencyKey: string | null;
  readonly body: unknown;
}

/** Keeps what is sent, as the API does. A test overrides one route with `server.use`. */
export const answerProposals = (
  stored: readonly Proposal[] = [],
  { pageSize = 25, clientName = "Harbour Coffee Co." } = {},
) => {
  const sent: Sent[] = [];
  const proposals = new Map(stored.map((proposal) => [proposal.id, proposal]));
  const activity = new Map<string, Activity[]>();

  const record = (request: Request, body: unknown = null) => {
    const url = new URL(request.url);
    sent.push({
      method: request.method,
      path: url.pathname.replace("/api/v1/proposals", ""),
      query: Object.fromEntries(url.searchParams),
      idempotencyKey: request.headers.get("Idempotency-Key"),
      body,
    });
    return url.searchParams;
  };

  const log = ({ id, revision }: Proposal, action: string, occurredAt: string) => {
    const earlier = activity.get(id) ?? [];
    const event: Activity = {
      id: `${id}-event-${earlier.length + 1}`,
      action: `proposal.${action}`,
      actor: "owner",
      occurredAt,
      data: { revision },
    };
    activity.set(id, [event, ...earlier]);
  };
  for (const proposal of stored) log(proposal, "created", proposal.createdAt);

  const save = (proposal: Proposal, action: string, status = 200) => {
    const now = new Date().toISOString();
    const saved = { ...proposal, updatedAt: now };
    proposals.set(saved.id, saved);
    log(saved, action, now);
    return HttpResponse.json(saved, { status });
  };

  const pageOf = <Row>(rows: readonly Row[], query: URLSearchParams) => {
    const from = Number(query.get("cursor") ?? 0);
    const to = from + Number(query.get("limit") ?? pageSize);
    return HttpResponse.json({
      data: rows.slice(from, to),
      nextCursor: to < rows.length ? String(to) : null,
    });
  };

  server.use(
    http.get(PROPOSALS, ({ request }) => {
      const query = record(request);
      const status = query.get("status");
      const clientId = query.get("clientId");
      const q = query.get("q")?.toLowerCase() ?? "";
      const direction = query.get("sort") === "createdAt" ? 1 : -1;
      const found = [...proposals.values()]
        .filter((proposal) => status === null || proposal.status === status)
        .filter((proposal) => clientId === null || proposal.clientId === clientId)
        .filter(({ title, number }) => `${title}\n${number}`.toLowerCase().includes(q))
        .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) * direction);
      return pageOf(
        found.map((proposal) => listItemOf(proposal, clientName)),
        query,
      );
    }),
    http.get(`${PROPOSALS}/:id`, ({ request, params }) => {
      record(request);
      const proposal = proposals.get(String(params.id));
      return proposal ? HttpResponse.json(proposal) : notFound();
    }),
    http.get(`${PROPOSALS}/:id/activity`, ({ request, params }) => {
      const query = record(request);
      const id = String(params.id);
      return proposals.has(id) ? pageOf(activity.get(id) ?? [], query) : notFound();
    }),
    http.post(PROPOSALS, async ({ request }) => {
      const body = (await request.json()) as NewBody;
      record(request, body);
      const place = proposals.size + 1;
      const number = `PRO-${String(place).padStart(4, "0")}`;
      const createdAt = new Date().toISOString();
      const blank = { ...BLANK, id: `proposal-${place}`, number, createdAt };
      return save(withBody(blank, body), "created", 201);
    }),
    http.patch(`${PROPOSALS}/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Body;
      record(request, body);
      const proposal = proposals.get(String(params.id));
      if (!proposal) return notFound();
      if (proposal.status !== "draft") return invalidState();
      return save(withBody(proposal, body), "updated");
    }),
    http.delete(`${PROPOSALS}/:id`, ({ request, params }) => {
      record(request);
      const proposal = proposals.get(String(params.id));
      if (!proposal) return notFound();
      if (proposal.status !== "draft" || proposal.revision > 0) return invalidState();
      proposals.delete(proposal.id);
      activity.delete(proposal.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(`${PROPOSALS}/:id/send`, ({ request, params }) => {
      record(request);
      if (!request.headers.has("Idempotency-Key")) return problem(400, "IDEMPOTENCY_KEY_REQUIRED");
      const proposal = proposals.get(String(params.id));
      if (!proposal) return notFound();
      if (proposal.status !== "draft") return invalidState();
      const problems = problemsOf(proposal);
      if (problems.length > 0) {
        return HttpResponse.json(
          { errorCode: "PROPOSAL_NOT_SENDABLE", detail: "Not sendable", problems },
          { status: 422 },
        );
      }
      const { id, validUntilOn } = proposal;
      const revision = proposal.revision + 1;
      const dayAfter = validUntilOn === null ? null : Date.parse(validUntilOn) + 86_400_000;
      return save(
        {
          ...proposal,
          status: "sent",
          revision,
          sentAt: new Date().toISOString(),
          viewedAt: null,
          expiresAt: dayAfter === null ? null : new Date(dayAfter).toISOString(),
          publicUrl: `https://app.test/p/proposals/${id}-${revision}`,
        },
        "sent",
      );
    }),
    http.post(`${PROPOSALS}/:id/revise`, ({ request, params }) => {
      record(request);
      const proposal = proposals.get(String(params.id));
      if (!proposal) return notFound();
      if (proposal.status === "draft") return HttpResponse.json(proposal);
      if (proposal.status === "accepted") return invalidState();
      return save(
        {
          ...proposal,
          status: "draft",
          publicUrl: null,
          viewedAt: null,
          declinedAt: null,
          declineReason: null,
          expiredAt: null,
          expiresAt: null,
          problems: problemsOf(proposal),
        },
        "revised",
      );
    }),
  );
  return sent;
};
