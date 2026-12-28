import { zodResolver } from "@hookform/resolvers/zod";
import { type FormEvent, type RefObject, useEffect, useRef, useState } from "react";
import {
  type DefaultValues,
  type FieldValues,
  type Path,
  type UseFormReturn,
  get,
  useForm,
} from "react-hook-form";
import type { z } from "zod/mini";
import { ApiError, type FieldError } from "@/shared/api/api-error";
import { fieldErrorsOf } from "./field-errors";

interface ApiFormOptions<Input extends FieldValues, Output> {
  readonly schema: z.core.$ZodType<Output, Input>;
  readonly defaultValues: DefaultValues<Input>;
  readonly onSubmit: (values: Output) => Promise<unknown>;
  /** Set when the form shows an `ErrorSummary`: it then gets the focus and the unplaced errors. */
  readonly hasSummary?: boolean;
}

interface Failure {
  readonly error: unknown;
  readonly unplacedErrors: readonly FieldError[];
}

export interface ApiForm<Input extends FieldValues = FieldValues, Output = unknown> {
  readonly form: UseFormReturn<Input, unknown, Output>;
  readonly formProps: {
    readonly ref: RefObject<HTMLFormElement | null>;
    readonly noValidate: true;
    readonly onSubmit: (event: FormEvent) => void;
  };
  readonly submit: () => void;
  readonly isPending: boolean;
  /** The last failed request, or null when every error is beside its field. */
  readonly formError: unknown;
  /** Errors from the schema or the API with no field on the page. */
  readonly unplacedErrors: readonly FieldError[];
  readonly hasSummary: boolean;
  readonly summaryRef: RefObject<HTMLElement | null>;
}

const NONE: readonly FieldError[] = [];

export const useApiForm = <Input extends FieldValues, Output>({
  schema,
  defaultValues,
  onSubmit,
  hasSummary = false,
}: ApiFormOptions<Input, Output>): ApiForm<Input, Output> => {
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    mode: "onChange",
    defaultValues,
    shouldFocusError: false,
  });
  const { isSubmitting } = form.formState;
  const [failure, setFailure] = useState<Failure | null>(null);
  const [finished, setFinished] = useState(0);
  const isRunning = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (finished === 0) return;
    const target =
      summaryRef.current ?? formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    target?.focus();
  }, [finished]);

  // A field that was hidden stays registered, but isn't mounted.
  const isOnPage = (path: string): boolean =>
    get(form.control._fields, `${path}._f.mount`) === true;

  const showFailure = (error: unknown) => {
    const fieldErrors =
      error instanceof ApiError && error.code === "VALIDATION_FAILED" ? error.fieldErrors : NONE;
    for (const { path, message } of fieldErrors) {
      if (isOnPage(path)) form.setError(path as Path<Input>, { type: "server", message });
    }
    const unplacedErrors = fieldErrors.filter(({ path }) => !isOnPage(path));
    const isPlaced = fieldErrors.length > 0 && unplacedErrors.length === 0;
    setFailure(isPlaced ? null : { error, unplacedErrors });
  };

  const showInvalid = (errors: object) => {
    const unplacedErrors = fieldErrorsOf(errors).filter(({ path }) => !isOnPage(path));
    if (unplacedErrors.length > 0) setFailure({ error: null, unplacedErrors });
  };

  const run = async () => {
    // The state alone is too late for a second press before the next render.
    if (isRunning.current) return;
    isRunning.current = true;
    setFailure(null);
    try {
      await form.handleSubmit(async (values) => {
        try {
          await onSubmit(values);
        } catch (error) {
          showFailure(error);
        }
      }, showInvalid)();
    } finally {
      isRunning.current = false;
      setFinished((count) => count + 1);
    }
  };

  return {
    form,
    formProps: {
      ref: formRef,
      noValidate: true,
      onSubmit: (event) => {
        event.preventDefault();
        void run();
      },
    },
    submit: () => void run(),
    isPending: isSubmitting,
    formError: failure?.error ?? null,
    unplacedErrors: failure?.unplacedErrors ?? NONE,
    hasSummary,
    summaryRef,
  };
};
