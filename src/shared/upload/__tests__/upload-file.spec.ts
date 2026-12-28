import { HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { answerRefresh, problem, tokensFor } from "@/shared/api/session/__tests__/support";
import { uploadFile } from "../upload-file";
import { answerUpload, fileAnswer, image, never } from "./support";

const run = (signal = new AbortController().signal, onSent?: () => void) => {
  const result = uploadFile({
    file: image(),
    purpose: "avatar",
    idempotencyKey: "key-1",
    signal,
    ...(onSent && { onSent }),
  });
  result.catch(() => undefined);
  return result;
};
const processing = () => fileAnswer("processing");

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("creates, sends, completes, then gives the id", async () => {
  const seen = answerUpload();
  const onSent = vi.fn<() => void>();

  await expect(run(undefined, onSent)).resolves.toEqual({ fileId: "file-1" });
  expect(seen.starts).toEqual([
    {
      key: "key-1",
      body: { purpose: "avatar", fileName: "ada.png", contentType: "image/png", sizeBytes: 4 },
    },
  ]);
  expect(seen.puts).toHaveLength(1);
  expect(seen.completes).toEqual(["file-1"]);
  expect(seen.polls).toHaveLength(0);
  expect(onSent).toHaveBeenCalledOnce();
});

it("sends no token, cookie or Content-Length to storage while signed in", async () => {
  vi.resetModules();
  vi.stubGlobal("navigator", {
    locks: { request: (_name: string, task: () => Promise<unknown>) => task() },
  });
  answerRefresh(() => HttpResponse.json(tokensFor("ada", "token-1")));
  const { session } = await import("@/shared/api/session");
  await session.load();
  expect(session.accessToken()).toBe("token-1");
  const seen = answerUpload();
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  const fresh = await import("../upload-file");
  await fresh.uploadFile({
    file: image(),
    purpose: "logo",
    idempotencyKey: "key-1",
    signal: new AbortController().signal,
  });

  const sent = seen.puts[0]?.headers;
  expect(sent?.get("Content-Type")).toBe("image/png");
  expect(sent?.get("Authorization")).toBeNull();
  expect(sent?.get("Cookie")).toBeNull();
  const init = fetchSpy.mock.calls.find(
    ([url]) => url === "https://storage.test/staging/file-1",
  )?.[1];
  expect(init?.credentials).toBe("omit");
  expect(new Headers(init?.headers).has("Content-Length")).toBe(false);
  fetchSpy.mockRestore();
});

describe("waiting for the API's check", () => {
  it("asks after 1 second, then every 2", async () => {
    const begin = Date.now();
    const seen = answerUpload({
      complete: processing,
      polls: [processing, processing, () => fileAnswer("ready")],
    });
    const result = run();
    await vi.advanceTimersByTimeAsync(900);
    expect(seen.polls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(6000);

    await expect(result).resolves.toEqual({ fileId: "file-1" });
    const [first = 0, second = 0, third = 0] = seen.polls;
    expect(first - begin).toBeGreaterThanOrEqual(1000);
    expect(second - first).toBeGreaterThanOrEqual(2000);
    expect(third - second).toBeGreaterThanOrEqual(2000);
  });

  it("waits for Retry-After on a 429", async () => {
    const limited = () =>
      HttpResponse.json(
        { errorCode: "TOO_MANY_REQUESTS" },
        { status: 429, headers: { "Retry-After": "10" } },
      );
    const seen = answerUpload({
      complete: processing,
      polls: [limited, () => fileAnswer("ready")],
    });
    const result = run();
    await vi.advanceTimersByTimeAsync(9000);
    expect(seen.polls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(4000);

    await expect(result).resolves.toEqual({ fileId: "file-1" });
  });

  it.each([
    ["the file stays in processing", processing],
    ["a request hangs", never],
  ])("stops after 60 seconds when %s", async (_name, poll) => {
    const seen = answerUpload({ complete: processing, polls: [poll] });
    const result = run();
    await vi.advanceTimersByTimeAsync(55_000);
    await expect(Promise.race([result, Promise.resolve("waiting")])).resolves.toBe("waiting");
    await vi.advanceTimersByTimeAsync(6000);

    await expect(result).rejects.toMatchObject({ reason: "slow" });
    const asked = seen.polls.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(seen.polls).toHaveLength(asked);
  });
});

describe("failures", () => {
  const lost = () => HttpResponse.error();
  const down = () => problem(503, "SERVICE_UNAVAILABLE");

  it.each([
    ["starting, with no connection", { start: lost }, "unavailable"],
    ["starting, when the API is down", { start: down }, "unavailable"],
    ["starting, over the quota", { start: () => problem(422, "FILE_QUOTA_EXCEEDED") }, "quota"],
    ["sending, with no connection", { put: lost }, "unfinished"],
    ["sending, when refused", { put: () => new HttpResponse(null, { status: 403 }) }, "unfinished"],
    ["completing, with no connection", { complete: lost }, "unfinished"],
    ["completing, too late", { complete: () => problem(410, "FILE_UPLOAD_EXPIRED") }, "unfinished"],
    ["completing, rejected", { complete: () => fileAnswer("rejected", "corrupt") }, "unreadable"],
    ["checking, with no connection", { complete: processing, polls: [lost] }, "unfinished"],
    ["checking, when the API is down", { complete: processing, polls: [down] }, "unavailable"],
    [
      "checking, rejected",
      { complete: processing, polls: [() => fileAnswer("rejected", "image_too_large")] },
      "pixels",
    ],
    [
      "checking, expired",
      { complete: processing, polls: [() => fileAnswer("expired")] },
      "unfinished",
    ],
  ])("%s", async (_name, answers, reason) => {
    answerUpload(answers);
    const result = run();
    await vi.advanceTimersByTimeAsync(1500);

    await expect(result).rejects.toMatchObject({ name: "UploadError", reason });
  });
});

describe("cancelling", () => {
  it.each([
    ["starting", { start: never }],
    ["sending", { put: never }],
    ["completing", { complete: never }],
    ["checking", { complete: processing, polls: [never] }],
    ["between checks", { complete: processing, polls: [processing] }],
  ])("stops while %s", async (_name, answers) => {
    const seen = answerUpload(answers);
    const controller = new AbortController();
    const result = run(controller.signal);
    await vi.advanceTimersByTimeAsync(1500);
    controller.abort();

    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    const asked = seen.polls.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(seen.polls).toHaveLength(asked);
  });
});
