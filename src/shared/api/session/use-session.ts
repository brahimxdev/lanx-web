import { useSyncExternalStore } from "react";
import { session } from "./app-session";
import type { SessionState } from "./session";

export const useSession = (): SessionState =>
  useSyncExternalStore(session.subscribe, session.getState);
