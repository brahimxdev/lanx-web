import { type ReactNode, useId, useRef } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { RequestId } from "@/shared/ui/error-message";
import { UPLOAD_RULES, type UploadPurpose, wordsFor } from "./upload-rules";
import { type UploadState, useUpload } from "./use-upload";

const NOUNS: Readonly<Record<UploadPurpose, string>> = { avatar: "photo", logo: "logo" };
const DISABLED = "data-disabled:pointer-events-none data-disabled:opacity-50";

const PROGRESS: Readonly<Partial<Record<UploadState["step"], string>>> = {
  uploading: "Uploading…",
  checking: "Checking the image…",
  saving: "Saving…",
  removing: "Removing…",
};

interface ImageUploadProps {
  readonly purpose: UploadPurpose;
  readonly hasImage: boolean;
  /** Saves the file. The image stays dimmed until it settles, and a failure is shown here. */
  readonly onUploaded: (fileId: string) => Promise<unknown>;
  readonly onRemove: () => Promise<unknown>;
  /** The current image, or what stands in for it. */
  readonly children: ReactNode;
}

export const ImageUpload = ({
  purpose,
  hasImage,
  onUploaded,
  onRemove,
  children,
}: ImageUploadProps) => {
  const { state, upload, remove } = useUpload({ purpose, onUploaded, onRemove });
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const messageId = useId();
  const noun = NOUNS[purpose];
  const progress = PROGRESS[state.step];
  const isBusy = progress !== undefined;

  const choose = () => inputRef.current?.click();

  const tryAgain = (retry: (() => Promise<void>) | null) => {
    chooseRef.current?.focus();
    if (retry === null) choose();
    else void retry();
  };

  return (
    <div className="flex items-center gap-4">
      <div className={cn("shrink-0 transition-opacity", isBusy && "opacity-50")}>{children}</div>
      <div className="flex min-w-0 flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            ref={chooseRef}
            variant="outline"
            aria-describedby={messageId}
            disabled={state.step === "saving" || state.step === "removing"}
            focusableWhenDisabled
            onClick={choose}
            className={DISABLED}
          >
            {hasImage ? `Change ${noun}` : `Add a ${noun}`}
          </Button>
          {hasImage && (
            <Button
              variant="ghost"
              aria-label={`Remove ${noun}`}
              disabled={isBusy}
              onClick={() => {
                chooseRef.current?.focus();
                void remove();
              }}
              className="px-4"
            >
              Remove
            </Button>
          )}
          <input
            ref={inputRef}
            type="file"
            hidden
            aria-label={`Choose a ${noun}`}
            accept={UPLOAD_RULES[purpose].types.join(",")}
            onChange={({ currentTarget }) => {
              const file = currentTarget.files?.[0];
              currentTarget.value = "";
              if (file) void upload(file);
            }}
          />
        </div>
        <div id={messageId} className="text-muted-foreground text-sm">
          <output>
            {progress}
            {(state.step === "saved" || state.step === "removed") && (
              <span className="sr-only">{`The ${noun} is ${state.step}. `}</span>
            )}
          </output>
          {state.step === "failed" && (
            <div role="alert">
              <p className="text-destructive">{wordsFor(state.error)}</p>
              {state.error.reason === "unknown" && <RequestId error={state.error.cause} />}
            </div>
          )}
          {!isBusy && state.step !== "failed" && (
            <p>JPEG, PNG or WebP, up to 5 MB. Anyone with the link can see this image.</p>
          )}
        </div>
        {state.step === "failed" && (
          <Button
            variant="ghost"
            onClick={() => tryAgain(state.retry)}
            className="text-link -mt-1 -mb-3 px-0 hover:bg-transparent hover:underline"
          >
            Try again
          </Button>
        )}
      </div>
    </div>
  );
};
