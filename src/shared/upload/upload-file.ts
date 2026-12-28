import { ApiError, NetworkError } from "@/shared/api/api-error";
import { api } from "@/shared/api/session";
import { UploadError, type UploadPurpose, rejectionError, toUploadError } from "./upload-rules";

const FIRST_WAIT_MS = 1000;
const NEXT_WAIT_MS = 2000;
const LIMIT_MS = 60_000;

interface UploadOptions {
  readonly file: File;
  readonly purpose: UploadPurpose;
  readonly idempotencyKey: string;
  readonly signal: AbortSignal;
  /** Called once the file is sent, when the API starts checking it. */
  readonly onSent?: () => void;
}

const pause = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason as Error);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop, { once: true });
  });

const start = async ({ file, purpose, idempotencyKey, signal }: UploadOptions) => {
  const { data } = await api.POST("/api/v1/files/uploads", {
    body: { purpose, fileName: file.name, contentType: file.type, sizeBytes: file.size },
    headers: { "Idempotency-Key": idempotencyKey },
    signal,
  });
  return data;
};

type Started = Awaited<ReturnType<typeof start>>;
type ApiFile = Started["file"];

const send = async (file: File, upload: Started["upload"], signal: AbortSignal) => {
  const headers = new Headers(upload.headers);
  headers.delete("Content-Length");
  const response = await fetch(upload.url, {
    method: upload.method,
    headers,
    body: file,
    credentials: "omit",
    signal,
  }).catch((error: unknown) => {
    throw new UploadError("unfinished", error);
  });
  if (!response.ok) throw new UploadError("unfinished");
};

const isReady = ({ status, rejectionReason }: ApiFile): boolean => {
  if (status === "rejected") throw rejectionError(rejectionReason);
  if (status !== "ready" && status !== "processing") throw new UploadError("unfinished");
  return status === "ready";
};

const poll = async (id: string, signal: AbortSignal) => {
  let wait = FIRST_WAIT_MS;
  for (;;) {
    await pause(wait, signal);
    wait = NEXT_WAIT_MS;
    try {
      const { data } = await api.GET("/api/v1/files/{id}", { params: { path: { id } }, signal });
      if (isReady(data)) return;
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 429)) throw error;
      wait = Math.max(NEXT_WAIT_MS, (error.retryAfterSeconds ?? 0) * 1000);
    }
  }
};

const waitUntilReady = async (id: string, signal: AbortSignal) => {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), LIMIT_MS);
  try {
    await poll(id, AbortSignal.any([signal, limit.signal]));
  } catch (error) {
    throw limit.signal.aborted ? new UploadError("slow", error) : error;
  } finally {
    clearTimeout(timer);
  }
};

const finish = async (id: string, signal: AbortSignal) => {
  const { data } = await api.POST("/api/v1/files/{id}/complete", {
    params: { path: { id } },
    signal,
  });
  if (!isReady(data)) await waitUntilReady(id, signal);
};

/** Throws an `UploadError`, or the signal's reason when it is cancelled. */
export const uploadFile = async (options: UploadOptions): Promise<{ readonly fileId: string }> => {
  const { file, signal, onSent } = options;
  let started: Started | null = null;
  try {
    started = await start(options);
    await send(file, started.upload, signal);
    onSent?.();
    await finish(started.file.id, signal);
    signal.throwIfAborted();
    return { fileId: started.file.id };
  } catch (error) {
    signal.throwIfAborted();
    throw started !== null && error instanceof NetworkError
      ? new UploadError("unfinished", error)
      : toUploadError(error);
  }
};
