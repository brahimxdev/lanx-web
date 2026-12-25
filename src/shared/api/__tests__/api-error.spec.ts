import { describe, expect, it } from "vitest";
import { toApiError } from "../api-error";

const problem = (status: number, body: object, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });

describe("toApiError", () => {
  it("reads field errors from a 422", async () => {
    const errors = [{ path: "lineItems.0.quantity", message: "Too small" }];
    const error = await toApiError(
      problem(422, {
        errorCode: "VALIDATION_FAILED",
        detail: "One or more fields are invalid.",
        requestId: "req-1",
        errors,
      }),
    );

    expect(error).toMatchObject({
      status: 422,
      code: "VALIDATION_FAILED",
      message: "One or more fields are invalid.",
      requestId: "req-1",
      retryAfterSeconds: null,
      fieldErrors: errors,
      problems: [],
    });
  });

  it("reads the problems of a document that can't be sent", async () => {
    const error = await toApiError(
      problem(422, { errorCode: "PROPOSAL_NOT_SENDABLE", problems: ["schedule_mismatch"] }),
    );

    expect(error.problems).toEqual(["schedule_mismatch"]);
  });

  it("reads Retry-After in seconds", async () => {
    const error = await toApiError(
      problem(429, { errorCode: "TOO_MANY_REQUESTS" }, { "Retry-After": "12" }),
    );

    expect(error.retryAfterSeconds).toBe(12);
  });

  it.each([
    ["HTML", "<html><h1>502 Bad Gateway</h1></html>"],
    ["an empty body", ""],
    ["JSON that isn't a problem", '{"message":"nope"}'],
    ["JSON null", "null"],
  ])("falls back for %s", async (_, body) => {
    const error = await toApiError(
      new Response(body, { status: 502, headers: { "X-Request-Id": "req-2" } }),
    );

    expect(error).toMatchObject({
      status: 502,
      code: "UNKNOWN",
      requestId: "req-2",
      fieldErrors: [],
      problems: [],
    });
  });

  it("keeps the code when another field is malformed", async () => {
    const error = await toApiError(problem(422, { errorCode: "VALIDATION_FAILED", errors: "x" }));

    expect(error).toMatchObject({ code: "VALIDATION_FAILED", fieldErrors: [] });
  });
});
