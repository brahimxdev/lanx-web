import { config } from "@/shared/config";
import { createApiClient } from "../client";
import { createQueryClient } from "../query-client";
import { withRefreshLock } from "./refresh";
import { createSession } from "./session";
import { createSessionMiddleware } from "./session-middleware";

export const queryClient = createQueryClient();

export const session = createSession({
  baseUrl: config.apiUrl,
  clearCache: () => queryClient.clear(),
  withLock: withRefreshLock,
  channel: new BroadcastChannel("lanx-session"),
});

export const api = createApiClient({
  baseUrl: config.apiUrl,
  middleware: [createSessionMiddleware(session)],
});
