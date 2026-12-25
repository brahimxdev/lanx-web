import type { Middleware } from "openapi-fetch";
import { toApiError, toRequestError } from "../api-error";
import type { Session } from "./session";

interface Sent {
  readonly retry: Request;
  readonly token: string;
  readonly userId: string | null;
}

const REFRESHABLE_CODES: readonly string[] = ["EXPIRED_TOKEN", "INVALID_TOKEN"];

const userIdOf = (session: Session) => {
  const state = session.getState();
  return state.status === "signed-in" ? state.user.id : null;
};

const isTokenRejected = async (response: Response) =>
  response.status === 401 && REFRESHABLE_CODES.includes((await toApiError(response.clone())).code);

export const createSessionMiddleware = (session: Session): Middleware => {
  const sent = new WeakMap<Request, Sent>();
  return {
    onRequest: ({ request }) => {
      const token = session.accessToken();
      if (token === null) return;
      request.headers.set("Authorization", `Bearer ${token}`);
      sent.set(request, { retry: request.clone(), token, userId: userIdOf(session) });
    },
    onResponse: async ({ request, response, options }) => {
      const original = sent.get(request);
      if (!original || !(await isTokenRejected(response))) return undefined;

      if (session.accessToken() === original.token) await session.refresh();

      const token = session.accessToken();
      // Never repeat one user's request as another.
      if (token === null || userIdOf(session) !== original.userId) return undefined;

      original.retry.headers.set("Authorization", `Bearer ${token}`);
      try {
        return await options.fetch(original.retry);
      } catch (error) {
        throw toRequestError(error);
      }
    },
  };
};
