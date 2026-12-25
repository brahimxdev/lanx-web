import { describe, expect, it } from "vitest";
import { boundaryProblem } from "./import-boundaries.js";

const ALLOWED = [
  ["shared/ui/button.tsx", "../lib/cn"],
  ["shared/ui/button.tsx", "react"],
  ["features/proposals/components/editor.tsx", "../domain/totals"],
  ["features/proposals/components/editor.tsx", "@/shared/ui/button"],
  ["features/proposals/components/editor.tsx", "@/features/clients"],
  ["features/proposals/components/editor.tsx", "@/features/clients/index"],
  ["features/proposals/domain/actions.ts", "./status"],
  ["features/proposals/domain/actions.ts", "@/shared/lib/money"],
  ["features/proposals/public/page.tsx", "../domain/totals"],
  ["features/proposals/public/page.tsx", "@/shared/api/client"],
  ["routes/proposals.tsx", "@/features/proposals"],
  ["routes/proposals.tsx", "@/shared/api/session"],
  ["routes/p/proposals.tsx", "@/features/proposals/public"],
  ["main.tsx", "@/routes/root"],
];

const REFUSED = [
  ["shared/ui/button.tsx", "@/features/clients"],
  ["shared/ui/button.tsx", "../../features/clients"],
  ["shared/ui/button.tsx", "@/routes/root"],
  ["features/proposals/components/editor.tsx", "@/features/clients/api"],
  ["features/proposals/components/editor.tsx", "../../clients/api"],
  ["features/proposals/api.ts", "@/routes/root"],
  ["features/proposals/domain/actions.ts", "react"],
  ["features/proposals/domain/actions.ts", "@tanstack/react-query"],
  ["features/proposals/domain/actions.ts", "../api"],
  ["features/proposals/public/page.tsx", "../api"],
  ["features/proposals/public/page.tsx", "../index"],
  ["features/proposals/public/page.tsx", "@/features/clients"],
  ["features/proposals/public/page.tsx", "@/shared/api/session"],
  ["features/proposals/public/page.tsx", "@/shared/api/session/refresh"],
  ["routes/proposals.tsx", "@/features/proposals/components/editor"],
  ["routes/p/proposals.tsx", "@/features/proposals"],
  ["routes/p/proposals.tsx", "@/shared/api/session"],
];

describe("boundaryProblem", () => {
  it.each(ALLOWED)("lets %s import %s", (file, specifier) => {
    expect(boundaryProblem(file, specifier)).toBeNull();
  });

  it.each(REFUSED)("stops %s importing %s", (file, specifier) => {
    expect(boundaryProblem(file, specifier)).toEqual(expect.any(String));
  });
});
