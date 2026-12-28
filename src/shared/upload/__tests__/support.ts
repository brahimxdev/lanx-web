import { File as NodeFile } from "node:buffer";
import { http, HttpResponse } from "msw";
import { API_URL, server } from "../../../../test/server";

export const START = `${API_URL}/api/v1/files/uploads`;
export const COMPLETE = `${API_URL}/api/v1/files/:id/complete`;
export const FILE = `${API_URL}/api/v1/files/:id`;
export const STORAGE = "https://storage.test/staging/:id";

type Answer = () => Response | Promise<Response>;

// Vitest can't send jsdom's own File with fetch.
export const image = (name = "ada.png", size = 4, type = "image/png") =>
  new NodeFile([new Uint8Array(size)], name, { type });

export const fileAnswer = (status: string, rejectionReason: string | null = null, id = "file-1") =>
  HttpResponse.json({ id, status, rejectionReason });

const inTurn = (answers: readonly Answer[], count: number) =>
  answers[Math.min(count, answers.length) - 1]?.() as HttpResponse<null>;

interface Answers {
  readonly start?: Answer;
  readonly put?: Answer;
  readonly complete?: Answer;
  readonly polls?: readonly Answer[];
}

/** Answers a whole upload. The files are `file-1`, `file-2` and so on. */
export const answerUpload = ({ start, put, complete, polls }: Answers = {}) => {
  const seen = {
    starts: [] as { readonly key: string | null; readonly body: unknown }[],
    puts: [] as Request[],
    completes: [] as string[],
    polls: [] as number[],
  };
  server.use(
    http.post(START, async ({ request }) => {
      seen.starts.push({
        key: request.headers.get("Idempotency-Key"),
        body: await request.json(),
      });
      if (start) return start() as Promise<HttpResponse<null>>;
      const id = `file-${seen.starts.length}`;
      return HttpResponse.json(
        {
          file: { id, status: "pending", rejectionReason: null },
          upload: {
            method: "PUT",
            url: STORAGE.replace(":id", id),
            headers: { "Content-Type": "image/png", "Content-Length": "999" },
          },
        },
        { status: 201 },
      );
    }),
    http.put(STORAGE, ({ request }) => {
      seen.puts.push(request);
      return (put?.() ?? new HttpResponse(null)) as HttpResponse<null>;
    }),
    http.post(COMPLETE, ({ params }) => {
      const id = String(params["id"]);
      seen.completes.push(id);
      return (complete?.() ?? fileAnswer("ready", null, id)) as HttpResponse<null>;
    }),
    http.get(FILE, () => {
      seen.polls.push(Date.now());
      return inTurn(polls ?? [() => fileAnswer("ready")], seen.polls.length);
    }),
  );
  return seen;
};

export const never = () => new Promise<Response>(() => undefined);
