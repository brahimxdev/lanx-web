import { http, HttpResponse } from "msw";
import { API_URL, server } from "../../../../../test/server";
import type { TokenResponse, WithLock } from "../refresh";

export const REFRESH = `${API_URL}/api/v1/auth/refresh`;
export const SIGN_IN = `${API_URL}/api/v1/auth/sign-in`;
export const PASSWORD = `${API_URL}/api/v1/auth/password`;
export const SIGN_OUT = `${API_URL}/api/v1/auth/sign-out`;

export const tokensFor = (userId: string, accessToken: string): TokenResponse => ({
  accessToken,
  tokenType: "Bearer",
  expiresIn: 900,
  user: {
    id: userId,
    email: `${userId}@example.com`,
    firstName: "Ada",
    lastName: null,
    timezone: "Africa/Lagos",
    emailVerified: true,
    emailVerifiedAt: null,
    hasPassword: true,
    avatarUrl: null,
    avatarFileId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
});

export const unverifiedTokensFor = (userId: string, accessToken: string): TokenResponse => {
  const tokens = tokensFor(userId, accessToken);
  return { ...tokens, user: { ...tokens.user, emailVerified: false } };
};

export const problem = (status: number, errorCode: string) =>
  HttpResponse.json({ errorCode, detail: errorCode }, { status });

export const createFakeLock = () => {
  let tail: Promise<unknown> = Promise.resolve();
  let holders = 0;
  const stats = { taken: 0, maxHolders: 0 };
  const withLock: WithLock = (task) => {
    const run = tail.then(async () => {
      holders += 1;
      stats.taken += 1;
      stats.maxHolders = Math.max(stats.maxHolders, holders);
      try {
        return await task();
      } finally {
        holders -= 1;
      }
    });
    tail = run.catch(() => undefined);
    return run;
  };
  return { withLock, stats };
};

/** Answers refreshes in order, and repeats the last answer. */
export const answerRefresh = (...answers: (() => Response | Promise<Response>)[]) => {
  const requests: Request[] = [];
  server.use(
    http.post(REFRESH, ({ request }) => {
      requests.push(request);
      const answer = answers[Math.min(requests.length, answers.length) - 1];
      return answer ? (answer() as Promise<HttpResponse<null>>) : HttpResponse.error();
    }),
  );
  return requests;
};
