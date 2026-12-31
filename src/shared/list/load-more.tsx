import { useLayoutEffect, useRef } from "react";
import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";

interface LoadMoreProps {
  readonly hasMore: boolean;
  readonly isLoading: boolean;
  readonly error: unknown;
  readonly onLoadMore: () => void;
}

export const LoadMore = ({ hasMore, isLoading, error, onLoadMore }: LoadMoreProps) => {
  const button = useRef<HTMLButtonElement>(null);
  const wasPressed = useRef(false);
  const hasError = Boolean(error);

  // The pressed button is replaced by Retry, or the other way round, which drops the focus.
  useLayoutEffect(() => {
    if (wasPressed.current && document.activeElement === document.body) button.current?.focus();
  }, [hasError]);

  if (!hasMore) return null;

  const loadButton = (
    <Button
      ref={button}
      variant="outline"
      disabled={isLoading}
      focusableWhenDisabled
      aria-busy={isLoading}
      className="data-disabled:pointer-events-none data-disabled:opacity-50 max-md:w-full"
      onClick={() => {
        wasPressed.current = true;
        onLoadMore();
      }}
    >
      {isLoading && "Loading…"}
      {!isLoading && (hasError ? "Retry" : "Load more")}
    </Button>
  );

  return hasError ? (
    <ErrorMessage error={error} action={loadButton} />
  ) : (
    <div className="flex justify-center">{loadButton}</div>
  );
};
