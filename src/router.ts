import { type RouterHistory, createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const createAppRouter = (history?: RouterHistory) =>
  createRouter({ routeTree, ...(history && { history }) });

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
  interface HistoryState {
    resetEmail?: string;
    isPasswordChanged?: boolean;
  }
}
