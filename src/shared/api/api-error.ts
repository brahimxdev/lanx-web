import { z } from "zod/mini";

export interface FieldError {
  readonly path: string;
  readonly message: string;
}

interface ApiErrorDetails {
  readonly status: number;
  readonly code: string;
  readonly message: string;
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly fieldErrors: readonly FieldError[];
  readonly problems: readonly string[];
}

export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly fieldErrors: readonly FieldError[];
  readonly problems: readonly string[];

  constructor(details: ApiErrorDetails) {
    super(details.message);
    this.status = details.status;
    this.code = details.code;
    this.requestId = details.requestId;
    this.retryAfterSeconds = details.retryAfterSeconds;
    this.fieldErrors = details.fieldErrors;
    this.problems = details.problems;
  }
}

export class NetworkError extends Error {
  override readonly name = "NetworkError";

  constructor(cause: unknown) {
    super("The API could not be reached.", { cause });
  }
}

export const toRequestError = (error: unknown): Error =>
  error instanceof Error && error.name === "AbortError" ? error : new NetworkError(error);

const problemSchema = z.object({
  errorCode: z.string(),
  detail: z.catch(z.string(), ""),
  requestId: z.catch(z.nullable(z.string()), null),
  errors: z.catch(z.array(z.object({ path: z.string(), message: z.string() })), []),
  problems: z.catch(z.array(z.string()), []),
});

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const retryAfterOf = (headers: Headers): number | null => {
  const value = headers.get("Retry-After");
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
};

export const toApiError = async (response: Response): Promise<ApiError> => {
  const { success, data } = problemSchema.safeParse(parseJson(await response.text()));
  return new ApiError({
    status: response.status,
    code: success ? data.errorCode : "UNKNOWN",
    message: (success && data.detail) || `The request failed with status ${response.status}.`,
    requestId: (success ? data.requestId : null) ?? response.headers.get("X-Request-Id"),
    retryAfterSeconds: retryAfterOf(response.headers),
    fieldErrors: success ? data.errors : [],
    problems: success ? data.problems : [],
  });
};
