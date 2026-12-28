import { useId } from "react";
import type { FieldValues, Path } from "react-hook-form";
import type { ApiForm } from "./use-api-form";

interface Entry {
  readonly path: string;
  readonly message: string;
}

const entriesOf = (errors: object, parent = ""): readonly Entry[] =>
  Object.entries(errors).flatMap(([key, error]: [string, unknown]) => {
    if (typeof error !== "object" || error === null) return [];
    const path = `${parent}${key}`;
    if ("type" in error && typeof error.type === "string") {
      const message = "message" in error && typeof error.message === "string" ? error.message : "";
      return [{ path, message }];
    }
    return entriesOf(error, `${path}.`);
  });

interface ErrorSummaryProps<Input extends FieldValues, Output> {
  readonly form: ApiForm<Input, Output>;
  /** Field names by path, in the order they are on the page. */
  readonly labels: Readonly<Record<string, string>>;
}

export const ErrorSummary = <Input extends FieldValues, Output>({
  form: { form, unplacedErrors, summaryRef },
  labels,
}: ErrorSummaryProps<Input, Output>) => {
  const titleId = useId();
  const order = Object.keys(labels);
  const rank = ({ path }: Entry) => (path in labels ? order.indexOf(path) : order.length);
  const entries = entriesOf(form.formState.errors).toSorted((a, b) => rank(a) - rank(b));
  if (entries.length + unplacedErrors.length === 0) return null;

  const textOf = ({ path, message }: Entry) =>
    path in labels ? `${labels[path]}: ${message}` : message;

  return (
    <section
      ref={summaryRef}
      aria-labelledby={titleId}
      tabIndex={-1}
      className="bg-status-danger rounded-panel flex flex-col gap-1 px-4 py-4"
    >
      <h2 id={titleId} className="text-status-danger-foreground font-semibold">
        Check these details
      </h2>
      <ul className="text-status-danger-foreground flex flex-col text-sm">
        {entries.map((entry) => (
          <li key={entry.path}>
            <button
              type="button"
              className="min-h-11 cursor-pointer text-left break-words underline"
              onClick={() => form.setFocus(entry.path as Path<Input>)}
            >
              {textOf(entry)}
            </button>
          </li>
        ))}
        {unplacedErrors.map((entry) => (
          <li key={`${entry.path} ${entry.message}`} className="py-3 break-words">
            {textOf(entry)}
          </li>
        ))}
      </ul>
    </section>
  );
};
