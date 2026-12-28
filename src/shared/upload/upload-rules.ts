import { ApiError, NetworkError } from "@/shared/api/api-error";
import type { paths } from "@/shared/api/schema";
import { formatWait } from "@/shared/lib/wait-time";

type StartUpload = paths["/api/v1/files/uploads"]["post"];
type ApiFile = StartUpload["responses"][201]["content"]["application/json"]["file"];
export type RejectionReason = NonNullable<ApiFile["rejectionReason"]>;
export type UploadPurpose = Extract<
  StartUpload["requestBody"]["content"]["application/json"]["purpose"],
  "avatar" | "logo"
>;

const IMAGE_TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"];
const MEBIBYTE = 1024 * 1024;

interface UploadRule {
  readonly types: readonly string[];
  readonly maxBytes: number;
}

export const UPLOAD_RULES: Readonly<Record<UploadPurpose, UploadRule>> = {
  avatar: { types: IMAGE_TYPES, maxBytes: 5 * MEBIBYTE },
  logo: { types: IMAGE_TYPES, maxBytes: 5 * MEBIBYTE },
};

const WORDS = {
  type: "Use a JPEG, PNG or WebP image.",
  size: "This image is larger than 5 MB.",
  pixels: "This image has too many pixels. Use a smaller one.",
  unreadable: "This image can’t be read. Try another one.",
  unusable: "This image can’t be used. Choose it again.",
  gone: "This image is no longer available. Choose it again.",
  unfinished: "The upload didn’t finish. Try again.",
  slow: "This is taking longer than usual. Try again.",
  quota: "You’ve used all your storage.",
  pending: "Too many uploads at once. Try again in a few minutes.",
  limited: "Too many attempts. Try again later.",
  unavailable: "Can’t reach Lanx. Try again in a moment.",
  unknown: "Something went wrong.",
} as const;

export type UploadProblem = keyof typeof WORDS;

export class UploadError extends Error {
  override readonly name = "UploadError";
  readonly reason: UploadProblem;

  constructor(reason: UploadProblem, cause?: unknown) {
    super(WORDS[reason], { cause });
    this.reason = reason;
  }
}

const REJECTIONS: Readonly<Partial<Record<RejectionReason, UploadProblem>>> = {
  type_not_allowed: "type",
  type_mismatch: "type",
  image_too_large: "pixels",
  corrupt: "unreadable",
  upload_mismatch: "unfinished",
  processing_failed: "unfinished",
};

const CODES: ReadonlyMap<string, UploadProblem> = new Map([
  ["FILE_TYPE_NOT_ALLOWED", "type"],
  ["FILE_TOO_LARGE", "size"],
  ["FILE_UPLOAD_MISSING", "unfinished"],
  ["FILE_UPLOAD_MISMATCH", "unfinished"],
  ["FILE_UPLOAD_EXPIRED", "unfinished"],
  ["FILE_INVALID_STATE", "unfinished"],
  ["FILE_QUOTA_EXCEEDED", "quota"],
  ["FILE_TOO_MANY_PENDING", "pending"],
  ["FILE_NOT_READY", "unusable"],
  ["FILE_ALREADY_ATTACHED", "unusable"],
  ["FILE_PURPOSE_MISMATCH", "unusable"],
  ["NOT_FOUND", "gone"],
]);

const NEEDS_ANOTHER_CHOICE: readonly UploadProblem[] = [
  "type",
  "size",
  "pixels",
  "unreadable",
  "unusable",
  "gone",
];

const problemOf = (error: unknown): UploadProblem => {
  if (error instanceof NetworkError) return "unavailable";
  if (!(error instanceof ApiError)) return "unknown";
  const known = CODES.get(error.code);
  if (known !== undefined) return known;
  if (error.status === 429) return "limited";
  return error.status === 503 ? "unavailable" : "unknown";
};

export const toUploadError = (error: unknown): UploadError =>
  error instanceof UploadError ? error : new UploadError(problemOf(error), error);

export const rejectionError = (reason: RejectionReason | null): UploadError =>
  new UploadError((reason === null ? undefined : REJECTIONS[reason]) ?? "unknown");

export const refusalFor = (
  file: Pick<File, "type" | "size">,
  purpose: UploadPurpose,
): UploadError | null => {
  const { types, maxBytes } = UPLOAD_RULES[purpose];
  if (!types.includes(file.type)) return new UploadError("type");
  if (file.size > maxBytes) return new UploadError("size");
  return file.size === 0 ? new UploadError("unreadable") : null;
};

export const needsAnotherChoice = ({ reason }: UploadError): boolean =>
  NEEDS_ANOTHER_CHOICE.includes(reason);

export const wordsFor = ({ reason, cause }: UploadError): string =>
  reason === "limited" && cause instanceof ApiError && cause.retryAfterSeconds !== null
    ? `Too many attempts. Try again in ${formatWait(cause.retryAfterSeconds)}.`
    : WORDS[reason];
