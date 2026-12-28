import { type ReactNode, useEffect, useState } from "react";
import { FormError } from "@/shared/form/form-error";
import { Button } from "@/shared/ui/button";
import { useResendCode } from "../api";

const WAIT_MS = 60_000;

const useCountdown = () => {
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

/** `children` go beside the button. */
export const ResendCode = ({ children }: { readonly children: ReactNode }) => {
  const resend = useResendCode();
  const { secondsLeft, start } = useCountdown();

  return (
    <div className="flex flex-col">
      <div className="-my-3 flex items-center justify-between gap-4">
        <Button
          variant="ghost"
          disabled={resend.isPending || secondsLeft > 0}
          focusableWhenDisabled
          onClick={() => resend.mutate(undefined, { onSuccess: start })}
          className="text-link data-disabled:text-muted-foreground px-0 hover:bg-transparent hover:underline data-disabled:pointer-events-none"
        >
          Send a new code
          {secondsLeft > 0 && (
            <span aria-hidden className="-ml-1 tabular-nums">
              in {secondsLeft} s
            </span>
          )}
        </Button>
        {children}
      </div>
      <output className="text-muted-foreground text-sm">
        {resend.isSuccess && <span className="block pt-6">Sent. Check your spam folder too.</span>}
      </output>
      {resend.isError && (
        <div className="pt-6">
          <FormError form={{ formError: resend.error, unplacedErrors: [], hasSummary: false }} />
        </div>
      )}
    </div>
  );
};
