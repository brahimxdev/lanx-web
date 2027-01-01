import { Button } from "@/shared/ui/button";
import { ErrorMessage } from "@/shared/ui/error-message";
import { PageHeader } from "@/shared/ui/page-header";

interface ClientLoadErrorProps {
  readonly title: string;
  readonly error: unknown;
  readonly onRetry: () => void;
}

export const ClientLoadError = ({ title, error, onRetry }: ClientLoadErrorProps) => (
  <>
    <PageHeader title={title} />
    <ErrorMessage
      error={error}
      action={
        <Button
          variant="outline"
          onClick={({ currentTarget }) => {
            currentTarget.closest("main")?.focus();
            onRetry();
          }}
        >
          Retry
        </Button>
      }
    />
  </>
);
