import type { paths } from "@/shared/api/schema";

export type Device =
  paths["/api/v1/auth/sessions"]["get"]["responses"][200]["content"]["application/json"]["data"][number];

export const deviceActionFor = ({ current }: Pick<Device, "current">): "sign-out" | null =>
  current ? null : "sign-out";

export const currentFirst = (devices: readonly Device[]): readonly Device[] =>
  devices.toSorted((a, b) => Number(b.current) - Number(a.current));
