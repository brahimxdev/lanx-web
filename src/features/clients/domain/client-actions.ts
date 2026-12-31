import type { Client } from "./client-schema";

export type ClientAction = "edit" | "archive" | "restore";

const ACTIONS: Record<Client["status"], readonly ClientAction[]> = {
  active: ["edit", "archive"],
  archived: ["edit", "restore"],
};

export const actionsFor = ({ status }: Pick<Client, "status">): readonly ClientAction[] =>
  ACTIONS[status];
