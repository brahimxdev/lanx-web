import { describe, expect, it } from "vitest";
import { ApiError, NetworkError } from "@/shared/api/api-error";
import {
  UploadError,
  needsAnotherChoice,
  refusalFor,
  rejectionError,
  toUploadError,
  wordsFor,
} from "../upload-rules";

const MEBIBYTE = 1024 * 1024;
const UNFINISHED = "The upload didn’t finish. Try again.";
const TYPE = "Use a JPEG, PNG or WebP image.";
const UNUSABLE = "This image can’t be used. Choose it again.";

const apiError = (code: string, status = 422, retryAfterSeconds: number | null = null) =>
  new ApiError({
    status,
    code,
    message: "API text",
    requestId: "req-1",
    retryAfterSeconds,
    fieldErrors: [],
    problems: [],
  });

describe.each(["avatar", "logo"] as const)("refusalFor %s", (purpose) => {
  it.each(["image/jpeg", "image/png", "image/webp"])("allows %s up to 5 MB", (type) => {
    expect(refusalFor({ type, size: 5 * MEBIBYTE }, purpose)).toBeNull();
    expect(refusalFor({ type, size: 1 }, purpose)).toBeNull();
  });

  it.each([
    ["application/pdf", 10, "type"],
    ["image/svg+xml", 10, "type"],
    ["", 10, "type"],
    ["image/png", 5 * MEBIBYTE + 1, "size"],
    ["image/png", 0, "unreadable"],
  ])("refuses %s of %i bytes", (type, size, reason) => {
    expect(refusalFor({ type, size }, purpose)?.reason).toBe(reason);
  });
});

it.each([
  ["FILE_TYPE_NOT_ALLOWED", 422, TYPE],
  ["FILE_TOO_LARGE", 422, "This image is larger than 5 MB."],
  ["FILE_UPLOAD_MISSING", 409, UNFINISHED],
  ["FILE_UPLOAD_MISMATCH", 422, UNFINISHED],
  ["FILE_UPLOAD_EXPIRED", 410, UNFINISHED],
  ["FILE_INVALID_STATE", 409, UNFINISHED],
  ["FILE_QUOTA_EXCEEDED", 422, "You’ve used all your storage."],
  ["FILE_TOO_MANY_PENDING", 429, "Too many uploads at once. Try again in a few minutes."],
  ["FILE_NOT_READY", 409, UNUSABLE],
  ["FILE_ALREADY_ATTACHED", 409, UNUSABLE],
  ["FILE_PURPOSE_MISMATCH", 422, UNUSABLE],
  ["NOT_FOUND", 404, "This image is no longer available. Choose it again."],
  ["TOO_MANY_REQUESTS", 429, "Too many attempts. Try again later."],
  ["SERVICE_UNAVAILABLE", 503, "Can’t reach Lanx. Try again in a moment."],
  ["INTERNAL", 500, "Something went wrong."],
])("has words for %s", (code, status, words) => {
  expect(wordsFor(toUploadError(apiError(code, status)))).toBe(words);
});

it("says how long a rate limit lasts", () => {
  expect(wordsFor(toUploadError(apiError("TOO_MANY_REQUESTS", 429, 120)))).toBe(
    "Too many attempts. Try again in 2 minutes.",
  );
});

it("has words for a lost connection, and for anything else", () => {
  expect(toUploadError(new NetworkError(null)).reason).toBe("unavailable");
  expect(toUploadError("?").reason).toBe("unknown");
});

it("keeps an UploadError as it is", () => {
  const error = new UploadError("slow");

  expect(toUploadError(error)).toBe(error);
});

it.each([
  ["type_not_allowed", TYPE],
  ["type_mismatch", TYPE],
  ["image_too_large", "This image has too many pixels. Use a smaller one."],
  ["corrupt", "This image can’t be read. Try another one."],
  ["upload_mismatch", UNFINISHED],
  ["processing_failed", UNFINISHED],
  ["pdf_encrypted", "Something went wrong."],
  [null, "Something went wrong."],
] as const)("has words for a file rejected as %s", (reason, words) => {
  expect(wordsFor(rejectionError(reason))).toBe(words);
});

it("asks for another choice only when the same file would fail again", () => {
  const reasons = ["type", "size", "pixels", "unreadable", "unusable", "gone"] as const;
  const others = ["unfinished", "slow", "quota", "pending", "limited", "unavailable"] as const;

  expect(reasons.every((reason) => needsAnotherChoice(new UploadError(reason)))).toBe(true);
  expect(others.some((reason) => needsAnotherChoice(new UploadError(reason)))).toBe(false);
});
