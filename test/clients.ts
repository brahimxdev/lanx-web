import { http, HttpResponse } from "msw";
import type { paths } from "@/shared/api/schema";
import { problem } from "@/shared/api/session/__tests__/support";
import { API_URL, server } from "./server";

type Client = paths["/api/v1/clients/{id}"]["get"]["responses"][200]["content"]["application/json"];
type Body = Partial<Client>;

export const CLIENTS = `${API_URL}/api/v1/clients`;

export const aClient = (given: Body = {}): Client => ({
  id: "client-1",
  status: "active",
  companyName: "Harbour Coffee Co.",
  firstName: null,
  lastName: null,
  displayName: "Harbour Coffee Co.",
  email: "daniel@harbourcoffee.example",
  phone: null,
  addressLine1: null,
  addressLine2: null,
  city: null,
  region: null,
  postalCode: null,
  country: null,
  taxId: null,
  notes: null,
  archivedAt: null,
  createdAt: "2026-12-12T09:00:00.000Z",
  updatedAt: "2026-12-12T09:00:00.000Z",
  ...given,
});

const displayNameOf = ({ companyName, firstName, lastName }: Client) =>
  companyName ?? [firstName, lastName].filter(Boolean).join(" ");

const notFound = () => problem(404, "NOT_FOUND");

interface Sent {
  readonly method: string;
  readonly path: string;
  readonly query: Record<string, string>;
  readonly idempotencyKey: string | null;
  readonly body: unknown;
}

/** Keeps what is sent, as the API does. A test overrides one route with `server.use`. */
export const answerClients = (stored: readonly Client[] = [], { pageSize = 25 } = {}) => {
  const sent: Sent[] = [];
  const clients = new Map(stored.map((client) => [client.id, client]));

  const record = (request: Request, body: unknown = null) => {
    const url = new URL(request.url);
    sent.push({
      method: request.method,
      path: url.pathname.replace("/api/v1/clients", ""),
      query: Object.fromEntries(url.searchParams),
      idempotencyKey: request.headers.get("Idempotency-Key"),
      body,
    });
    return url.searchParams;
  };

  const save = (client: Client) => {
    const saved = { ...client, displayName: displayNameOf(client) };
    clients.set(saved.id, saved);
    return HttpResponse.json(saved);
  };

  const change = (id: unknown, changes: Body) => {
    const client = clients.get(String(id));
    return client ? save({ ...client, ...changes }) : notFound();
  };

  server.use(
    http.get(CLIENTS, ({ request }) => {
      const query = record(request);
      const status = query.get("status") ?? "active";
      const q = query.get("q")?.toLowerCase() ?? "";
      const sort = query.get("sort") ?? "name";
      const field = sort.endsWith("name") ? "displayName" : "createdAt";
      const found = [...clients.values()]
        .filter((client) => status === "all" || client.status === status)
        .filter((client) => `${client.displayName} ${client.email}`.toLowerCase().includes(q))
        .toSorted((a, b) => a[field].localeCompare(b[field]) * (sort.startsWith("-") ? -1 : 1));
      const from = Number(query.get("cursor") ?? 0);
      const to = from + pageSize;
      return HttpResponse.json({
        data: found.slice(from, to),
        nextCursor: to < found.length ? String(to) : null,
      });
    }),
    http.get(`${CLIENTS}/:id`, ({ request, params }) => {
      record(request);
      const client = clients.get(String(params.id));
      return client ? HttpResponse.json(client) : notFound();
    }),
    http.post(CLIENTS, async ({ request }) => {
      const body = (await request.json()) as Body;
      record(request, body);
      const id = `client-${clients.size + 1}`;
      const blank = aClient({ id, companyName: null });
      return save({ ...blank, ...body });
    }),
    http.patch(`${CLIENTS}/:id`, async ({ request, params }) => {
      const body = (await request.json()) as Body;
      record(request, body);
      return change(params.id, body);
    }),
    http.post(`${CLIENTS}/:id/archive`, ({ request, params }) => {
      record(request);
      return change(params.id, { status: "archived", archivedAt: new Date().toISOString() });
    }),
    http.post(`${CLIENTS}/:id/restore`, ({ request, params }) => {
      record(request);
      return change(params.id, { status: "active", archivedAt: null });
    }),
  );
  return sent;
};
