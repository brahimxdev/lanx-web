import { useEffect, useRef, useState } from "react";
import { useIdempotencyKey } from "@/shared/api/idempotency";
import { uploadFile } from "./upload-file";
import {
  type UploadError,
  type UploadPurpose,
  needsAnotherChoice,
  refusalFor,
  toUploadError,
} from "./upload-rules";

export type UploadState =
  | { readonly step: "idle" | "uploading" | "checking" | "saving" | "removing" }
  | { readonly step: "saved" | "removed" }
  | {
      readonly step: "failed";
      readonly error: UploadError;
      /** Null when only another file can help. */
      readonly retry: (() => Promise<void>) | null;
    };

interface UploadCallbacks {
  readonly purpose: UploadPurpose;
  readonly onUploaded: (fileId: string) => Promise<unknown>;
  readonly onRemove: () => Promise<unknown>;
}

export const useUpload = ({ purpose, onUploaded, onRemove }: UploadCallbacks) => {
  const [state, setState] = useState<UploadState>({ step: "idle" });
  const keys = useIdempotencyKey();
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const upload = async (file: File): Promise<void> => {
    running.current?.abort();
    const controller = new AbortController();
    const { signal } = controller;
    running.current = controller;

    const refusal = refusalFor(file, purpose);
    if (refusal !== null) {
      setState({ step: "failed", error: refusal, retry: null });
      return;
    }

    setState({ step: "uploading" });
    keys.reset();
    const idempotencyKey = keys.keyFor({ purpose, name: file.name, size: file.size });
    try {
      const { fileId } = await uploadFile({
        file,
        purpose,
        idempotencyKey,
        signal,
        onSent: () => setState({ step: "checking" }),
      });
      setState({ step: "saving" });
      await onUploaded(fileId);
      setState({ step: "saved" });
    } catch (cause) {
      if (signal.aborted) return;
      const error = toUploadError(cause);
      setState({
        step: "failed",
        error,
        retry: needsAnotherChoice(error) ? null : () => upload(file),
      });
    }
  };

  const remove = async (): Promise<void> => {
    setState({ step: "removing" });
    try {
      await onRemove();
      setState({ step: "removed" });
    } catch (error) {
      setState({ step: "failed", error: toUploadError(error), retry: remove });
    }
  };

  return { state, upload, remove };
};
