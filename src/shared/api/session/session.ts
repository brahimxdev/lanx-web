import { createApiClient, type ApiClient } from "../client";
import {
  isTokenRefused,
  requestTokens,
  shareInFlight,
  type TokenResponse,
  type WithLock,
} from "./refresh";

export type User = TokenResponse["user"];

export type SessionState =
  | { readonly status: "loading" }
  | { readonly status: "signed-in"; readonly user: User }
  | { readonly status: "signed-out" }
  | { readonly status: "unavailable" };

interface ExchangeCall {
  readonly client: ApiClient;
  readonly token: string | null;
}

export interface Session {
  readonly getState: () => SessionState;
  readonly subscribe: (listener: () => void) => () => void;
  readonly accessToken: () => string | null;
  readonly load: () => Promise<void>;
  readonly start: (tokens: TokenResponse) => void;
  readonly refresh: () => Promise<void>;
  readonly exchange: (request: (call: ExchangeCall) => Promise<TokenResponse>) => Promise<void>;
  readonly updateUser: (user: User) => void;
  readonly signOut: () => Promise<void>;
}

interface SessionOptions {
  readonly baseUrl: string;
  readonly clearCache: () => void;
  readonly withLock: WithLock;
  readonly channel: BroadcastChannel;
}

const SIGNED_OUT = "signed-out";

export const createSession = ({
  baseUrl,
  clearCache,
  withLock,
  channel,
}: SessionOptions): Session => {
  const client = createApiClient({ baseUrl });
  const listeners = new Set<() => void>();
  let state: SessionState = { status: "loading" };
  let token: string | null = null;
  let version = 0;

  const setState = (next: SessionState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const start = ({ accessToken, user }: TokenResponse) => {
    version += 1;
    if (state.status === "signed-in" && state.user.id !== user.id) clearCache();
    token = accessToken;
    setState({ status: "signed-in", user });
  };

  const end = () => {
    version += 1;
    token = null;
    clearCache();
    setState({ status: "signed-out" });
  };

  const refresh = shareInFlight(async () => {
    const startedAt = version;
    const tokens = await requestTokens(client, withLock);
    // A sign-in or sign-out that happened meanwhile is newer than this answer.
    if (version !== startedAt) return;
    if (tokens) start(tokens);
    else end();
  });

  const isSignedInAs = (userId: string) => state.status === "signed-in" && state.user.id === userId;

  const exchange: Session["exchange"] = async (request) => {
    const userId = state.status === "signed-in" ? state.user.id : null;
    const attempt = () => withLock(async () => start(await request({ client, token })));
    try {
      await attempt();
    } catch (error) {
      if (!isTokenRefused(error)) throw error;
      // Outside the lock, which refresh takes itself.
      await refresh();
      if (userId === null || !isSignedInAs(userId)) throw error;
      await attempt();
    }
  };

  const updateUser = (user: User) => {
    if (isSignedInAs(user.id)) setState({ status: "signed-in", user });
  };

  const load = async () => {
    if (state.status === "signed-in" || state.status === "signed-out") return;
    if (state.status === "unavailable") setState({ status: "loading" });
    try {
      await refresh();
    } catch {
      if (state.status === "loading") setState({ status: "unavailable" });
    }
  };

  // Under the lock, so a refresh in progress can't set a new cookie after this clears it.
  const signOut = () =>
    withLock(async () => {
      await client.POST("/api/v1/auth/sign-out", { credentials: "include" });
      end();
      channel.postMessage(SIGNED_OUT);
    });

  channel.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    if (data === SIGNED_OUT) end();
  });

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    accessToken: () => token,
    load,
    start,
    refresh,
    exchange,
    updateUser,
    signOut,
  };
};
