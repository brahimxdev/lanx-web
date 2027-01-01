import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { answerRefresh, tokensFor } from "@/shared/api/session/__tests__/support";
import { answerBusiness } from "../../../../test/business";
import { API_URL, server } from "../../../../test/server";
import type { Device } from "../domain/device";
import { renderApp } from "../../../../test/app";

export const DEVICES = `${API_URL}/api/v1/auth/sessions`;

const device = (changes: Partial<Device>): Device => ({
  id: "device-1",
  current: false,
  deviceLabel: null,
  signInMethod: "password",
  userAgent: null,
  ip: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  lastSignedInAt: "2026-12-01T00:00:00.000Z",
  lastActiveAt: "2026-12-03T07:30:00.000Z",
  ...changes,
});

export const PHONE = device({
  id: "phone",
  deviceLabel: "Safari on iOS",
  signInMethod: "oidc",
  ip: "105.112.8.201",
  lastActiveAt: "2026-12-26T20:05:00.000Z",
});
export const UNKNOWN = device({ id: "unknown" });
export const THIS = device({ id: "this", current: true, deviceLabel: "Chrome on macOS" });

/** Lists the devices, and signs them out when asked. */
export const answerDevices = (...listed: Device[]) => {
  const seen = { lists: 0, signedOut: [] as string[] };
  let devices = listed;
  server.use(
    http.get(DEVICES, () => {
      seen.lists += 1;
      return HttpResponse.json({ data: devices });
    }),
    http.delete(`${DEVICES}/:id`, ({ params }) => {
      seen.signedOut.push(String(params["id"]));
      devices = devices.filter(({ id }) => id !== params["id"]);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(`${DEVICES}/revoke-others`, () => {
      seen.signedOut.push("others");
      devices = devices.filter(({ current }) => current);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return seen;
};

/** The whole page, signed in with "token-1". */
export const openSecurity = async ({ hasPassword = true } = {}) => {
  answerBusiness();
  const tokens = tokensFor("user-1", "token-1");
  answerRefresh(() => HttpResponse.json({ ...tokens, user: { ...tokens.user, hasPassword } }));
  const page = await renderApp("/settings/security");
  await screen.findByRole("heading", { name: "Devices" });
  return page;
};
