import { type ReactNode, useEffect, useState } from "react";
import { FormError } from "@/shared/form/form-error";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/button";
import { useResendCode } from "../api";

const WAIT_MS = 60_000;

export const useCountdown = () => {
  const [endsAt, setEndsAt] = useState(0);
  const [now, setNow] = useState(0);
  const isRunning = endsAt > now;
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const start = () => {
    const startedAt = Date.now();
    setNow(startedAt);
    setEndsAt(startedAt + WAIT_MS);
  };
  return { secondsLeft: isRunning ? Math.ceil((endsAt - now) / 1000) : 0, start };
};

interface ResendButtonProps {
  readonly isPending: boolean;
  readonly secondsLeft: number;
  readonly onClick: () => void;
}

export const ResendButton = ({ isPending, secondsLeft, onClick }: ResendButtonProps) => (
  <Button
    variant="ghost"
    disabled={isPending || secondsLeft > 0}
    focusableWhenDisabled
    onClick={onClick}
    className="text-link data-disabled:text-muted-foreground px-0 hover:bg-transparent hover:underline data-disabled:pointer-events-none"
  >
    Send a new code
    {secondsLeft > 0 && (
      <span aria-hidden className="-ml-1 tabular-nums">
        in {secondsLeft} s
      </span>
    )}
  </Button>
);

interface ResendStatusProps {
  readonly resend: Pick<ReturnType<typeof useResendCode>, "isSuccess" | "isError" | "error">;
  /** The space above, which is only there with a message. */
  readonly className: string;
}

export const ResendStatus = ({ resend, className }: ResendStatusProps) => (
  <>
    <output className="text-muted-foreground text-sm">
      {resend.isSuccess && (
        <span className={cn("block", className)}>Sent. Check your spam folder too.</span>
      )}
    </output>
    {resend.isError && (
      <div className={className}>
        <FormError form={{ formError: resend.error, unplacedErrors: [], hasSummary: false }} />
      </div>
    )}
  </>
);

/** `children` go beside the button. */
export const ResendCode = ({ children }: { readonly children: ReactNode }) => {
  const resend = useResendCode();
  const { secondsLeft, start } = useCountdown();

  return (
    <div className="flex flex-col">
      <div className="-my-3 flex items-center justify-between gap-4">
        <ResendButton
          isPending={resend.isPending}
          secondsLeft={secondsLeft}
          onClick={() => resend.mutate(undefined, { onSuccess: start })}
        />
        {children}
      </div>
      <ResendStatus resend={resend} className="pt-6" />
    </div>
  );
};
