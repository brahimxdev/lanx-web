import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it } from "vitest";
import { answerReference } from "../../../../test/business";
import { server } from "../../../../test/server";
import { useCountries, useCurrencies, useProfessions } from "../reference";
import { queryClient, session } from "../session";
import { tokensFor } from "../session/__tests__/support";

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

beforeEach(() => {
  queryClient.clear();
  session.start(tokensFor("user-1", "token"));
});
afterEach(() => server.events.removeAllListeners());

it.each([
  ["countries", useCountries, { code: "NG", name: "Nigeria" }],
  ["professions", useProfessions, { code: "tutor", label: "Tutor" }],
  ["currencies", useCurrencies, { code: "JPY", minorUnits: 0 }],
])("reads the %s without the access token of who is signed in", async (_name, useList, item) => {
  const sent: (string | null)[] = [];
  server.events.on("request:start", ({ request }) => {
    sent.push(request.headers.get("Authorization"));
  });
  answerReference();
  const { result } = renderHook(() => useList(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));

  expect(result.current.data).toContainEqual(expect.objectContaining(item));
  expect(sent).toEqual([null]);
});
