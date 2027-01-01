import { type ReactNode, useEffect, useEffectEvent } from "react";
import { ApiError } from "@/shared/api/api-error";
import { useCountries } from "@/shared/api/reference";
import { ErrorSummary } from "@/shared/form/error-summary";
import { FormError } from "@/shared/form/form-error";
import { FormSection } from "@/shared/form/form-section";
import { ReferenceField, toCountryOption } from "@/shared/form/reference-field";
import { resetToSaved } from "@/shared/form/reset-to-saved";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { useUnsavedChanges } from "@/shared/form/use-unsaved-changes";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { Textarea } from "@/shared/ui/textarea";
import {
  type Client,
  type ClientFields,
  type ClientValues,
  clientFieldsOf,
  clientSchema,
} from "../domain/client-schema";

const LABELS = {
  companyName: "Company name",
  firstName: "First name",
  lastName: "Last name",
  email: "Email",
  phone: "Phone (optional)",
  addressLine1: "Address line 1",
  addressLine2: "Address line 2",
  city: "City",
  region: "Region",
  postalCode: "Postal code",
  country: "Country",
  taxId: "Tax ID",
  notes: "Private notes",
} as const satisfies Record<keyof ClientFields, string>;

const WORDS = {
  NOT_FOUND: "This client no longer exists.",
  IDEMPOTENCY_KEY_IN_USE: "Still saving. Try again in a moment.",
};

const FORM = "flex w-full max-w-160 flex-col gap-8";
const PAIR = "grid items-start gap-x-4 gap-y-6 sm:grid-cols-2";

type DirtyFields = Partial<Record<keyof ClientFields, unknown>>;

interface ClientFormProps {
  /** The client to edit. Without one, the form adds a client. */
  readonly client?: Client;
  readonly submitLabel: string;
  readonly cancel: ReactNode;
  /** Saves and leaves the page: until it ends, leaving doesn't ask. */
  readonly onSave: (values: ClientValues, dirtyFields: DirtyFields) => Promise<void>;
}

export const ClientForm = ({ client, submitLabel, cancel, onSave }: ClientFormProps) => {
  const countries = useCountries();
  const apiForm = useApiForm({
    schema: clientSchema,
    defaultValues: clientFieldsOf(client),
    hasSummary: true,
    onSubmit: async (values) => {
      try {
        await onSave(values, dirtyFields);
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== "ALREADY_EXISTS") throw error;
        form.setError("email", {
          type: "server",
          message: "You already have an active client with this email.",
        });
      }
    },
  });
  const { form } = apiForm;
  const { errors, dirtyFields, isDirty } = form.formState;
  const unsavedPrompt = useUnsavedChanges({ isDirty, isSaving: apiForm.isPending });

  const showSaved = useEffectEvent((saved: Client) => resetToSaved(form, clientFieldsOf(saved)));
  useEffect(() => {
    if (client !== undefined) showSaved(client);
  }, [client]);

  const text = (name: Exclude<keyof ClientFields, "country">) => ({
    autoComplete: "off",
    ...form.register(name),
  });

  return (
    <>
      <form {...apiForm.formProps} className={FORM}>
        <ErrorSummary form={apiForm} labels={LABELS} />
        <FormSection title="Client">
          <Field
            label={LABELS.companyName}
            description="Enter a company name, a first name, or both."
            error={errors.companyName?.message}
          >
            <Input {...text("companyName")} />
          </Field>
          <div className={PAIR}>
            <Field label={LABELS.firstName} error={errors.firstName?.message}>
              <Input
                autoComplete="off"
                {...form.register("firstName", {
                  // Always there, it would put an error on a company name nobody has touched.
                  deps: errors.companyName === undefined ? [] : ["companyName"],
                })}
              />
            </Field>
            <Field label={LABELS.lastName} error={errors.lastName?.message}>
              <Input {...text("lastName")} />
            </Field>
          </div>
          <div className={PAIR}>
            <Field
              label={LABELS.email}
              description="Proposals and contracts are sent here."
              error={errors.email?.message}
            >
              <Input type="email" {...text("email")} />
            </Field>
            <Field label={LABELS.phone} error={errors.phone?.message}>
              <Input type="tel" {...text("phone")} />
            </Field>
          </div>
        </FormSection>
        <FormSection title="Address (optional)">
          <Field label={LABELS.addressLine1} error={errors.addressLine1?.message}>
            <Input {...text("addressLine1")} />
          </Field>
          <Field label={LABELS.addressLine2} error={errors.addressLine2?.message}>
            <Input {...text("addressLine2")} />
          </Field>
          <div className={PAIR}>
            <Field label={LABELS.city} error={errors.city?.message}>
              <Input {...text("city")} />
            </Field>
            <Field label={LABELS.region} error={errors.region?.message}>
              <Input {...text("region")} />
            </Field>
          </div>
          <div className={PAIR}>
            <Field label={LABELS.postalCode} error={errors.postalCode?.message}>
              <Input {...text("postalCode")} />
            </Field>
            <ReferenceField
              label={LABELS.country}
              name="country"
              control={form.control}
              list={countries}
              toOption={toCountryOption}
              error={errors.country?.message}
            />
          </div>
        </FormSection>
        <FormSection title="Tax and notes (optional)">
          <Field label={LABELS.taxId} error={errors.taxId?.message}>
            <Input {...text("taxId")} />
          </Field>
          <Field
            label={LABELS.notes}
            description="Only you can see these."
            error={errors.notes?.message}
          >
            <Textarea {...text("notes")} />
          </Field>
        </FormSection>
        <FormError form={apiForm} words={WORDS} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <SubmitButton isPending={apiForm.isPending} disabled={client !== undefined && !isDirty}>
            {submitLabel}
          </SubmitButton>
          {cancel}
        </div>
      </form>
      {unsavedPrompt}
    </>
  );
};

export const ClientFormSkeleton = () => (
  <div className={FORM}>
    <output className="sr-only">Loading</output>
    {[5, 6, 2].map((fields) => (
      <div key={fields} className="flex flex-col gap-6">
        <Skeleton className="h-7 w-24" />
        <div className={PAIR}>
          {Array.from({ length: fields }, (_, index) => (
            <Skeleton key={index} className="h-18" />
          ))}
        </div>
      </div>
    ))}
  </div>
);
