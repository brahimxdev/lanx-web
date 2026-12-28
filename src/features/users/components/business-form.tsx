import type { UseQueryResult } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useEffectEvent, useId, useMemo, useRef } from "react";
import { type Control, Controller, useWatch } from "react-hook-form";
import { useCountries, useProfessions } from "@/shared/api/reference";
import { ErrorSummary } from "@/shared/form/error-summary";
import { FormError } from "@/shared/form/form-error";
import { resetToSaved } from "@/shared/form/reset-to-saved";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { useUnsavedChanges } from "@/shared/form/use-unsaved-changes";
import { safeRedirect } from "@/shared/lib/redirect";
import { Button } from "@/shared/ui/button";
import { Combobox, type ComboboxOption } from "@/shared/ui/combobox";
import { ErrorMessage } from "@/shared/ui/error-message";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { Skeleton } from "@/shared/ui/skeleton";
import { toast } from "@/shared/ui/toast";
import { ImageUpload } from "@/shared/upload";
import { useBusinessProfile, useUpdateBusiness } from "../api";
import {
  type BusinessFields,
  type BusinessProfile,
  OTHER_PROFESSION,
  businessChanges,
  businessFieldsOf,
  businessSchema,
} from "../domain/business-schema";
import { LogoPreview } from "./logo-preview";

const LABELS = {
  businessName: "Business name",
  legalName: "Legal name",
  profession: "Profession",
  professionOther: "Your profession",
  website: "Website",
  phone: "Phone",
  addressLine1: "Address line 1",
  addressLine2: "Address line 2",
  city: "City",
  region: "Region",
  postalCode: "Postal code",
  country: "Country",
  taxId: "Tax ID",
} as const satisfies Record<keyof BusinessFields, string>;

const PAIR = "grid items-start gap-x-4 gap-y-6 sm:grid-cols-2";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

const Group = ({ title, children }: { readonly title: string; readonly children: ReactNode }) => {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-6">
      <h2 id={titleId} className="text-lg/7 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
};

interface ReferenceFieldProps<Item> {
  readonly name: "country" | "profession";
  readonly control: Control<BusinessFields>;
  readonly list: UseQueryResult<readonly Item[]>;
  readonly toOption: (item: Item) => ComboboxOption;
  readonly error: string | undefined;
  readonly onChange?: (value: string | null) => void;
}

const ReferenceField = <Item,>({
  name,
  control,
  list: { data, isError, isFetching, refetch },
  toOption,
  error,
  onChange,
}: ReferenceFieldProps<Item>) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const hasTriedAgain = useRef(false);
  const options = useMemo(() => data?.map(toOption) ?? [], [data, toOption]);
  const isLoaded = data !== undefined;
  const hasFailed = isError && !isLoaded;

  // "Try again" goes away with the focus on it.
  useEffect(() => {
    if (isLoaded && hasTriedAgain.current) inputRef.current?.focus();
  }, [isLoaded]);

  return (
    <Field
      label={LABELS[name]}
      error={error}
      {...(hasFailed && {
        description: "Couldn’t load the list.",
        action: (
          <Button
            variant="ghost"
            aria-label={`Try again to load the list for ${LABELS[name]}`}
            disabled={isFetching}
            focusableWhenDisabled
            onClick={() => {
              hasTriedAgain.current = true;
              void refetch();
            }}
            className="text-link px-0 hover:bg-transparent hover:underline data-disabled:opacity-50"
          >
            Try again
          </Button>
        ),
      })}
    >
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Combobox
            ref={(input) => {
              field.ref(input);
              inputRef.current = input;
            }}
            // A bare code would show until its label is here.
            value={isLoaded || hasFailed ? field.value : null}
            onBlur={field.onBlur}
            onChange={(value) => {
              field.onChange(value);
              onChange?.(value);
            }}
            options={options}
            disabled={!isLoaded}
            {...(!isLoaded && !hasFailed && { placeholder: "Loading…" })}
          />
        )}
      />
    </Field>
  );
};

type Countries = ReturnType<typeof useCountries>;
type Professions = ReturnType<typeof useProfessions>;

const toCountryOption = ({ code, name }: NonNullable<Countries["data"]>[number]) => ({
  value: code,
  label: name,
});

const toProfessionOption = ({
  code,
  label,
  category,
}: NonNullable<Professions["data"]>[number]) => ({
  value: code,
  label,
  group: capitalised(category),
});

interface SetupProps {
  /** As a step after sign-up: saving and skipping go on to `redirectTo`. */
  readonly isSetup: boolean;
  readonly redirectTo: string | undefined;
}

interface LoadedFormProps extends SetupProps {
  readonly profile: BusinessProfile;
  readonly countries: Countries;
  readonly professions: Professions;
}

const LoadedForm = ({ profile, countries, professions, isSetup, redirectTo }: LoadedFormProps) => {
  const router = useRouter();
  const update = useUpdateBusiness();
  const updateLogo = useUpdateBusiness();
  const goOn = () => router.history.push(safeRedirect(redirectTo));
  const apiForm = useApiForm({
    schema: businessSchema,
    defaultValues: businessFieldsOf(profile),
    hasSummary: true,
    onSubmit: async (values) => {
      const changes = businessChanges(values, dirtyFields);
      if (Object.keys(changes).length > 0) {
        const sent = form.getValues();
        const saved = await update.mutateAsync(changes);
        resetToSaved(form, businessFieldsOf(saved), sent);
        if (!isSetup) toast.success({ title: "Changes saved" });
      }
      if (isSetup) goOn();
    },
  });
  const { form } = apiForm;
  const { errors, dirtyFields, isDirty } = form.formState;
  const profession = useWatch({ control: form.control, name: "profession" });
  const unsavedPrompt = useUnsavedChanges({ isDirty, isSaving: apiForm.isPending });

  const showProfile = useEffectEvent((saved: BusinessProfile) =>
    resetToSaved(form, businessFieldsOf(saved)),
  );
  useEffect(() => showProfile(profile), [profile]);

  return (
    <>
      <ImageUpload
        purpose="logo"
        hasImage={profile.logoUrl !== null}
        onUploaded={(logoFileId) => updateLogo.mutateAsync({ logoFileId })}
        onRemove={() => updateLogo.mutateAsync({ logoFileId: null })}
      >
        <LogoPreview url={profile.logoUrl} />
      </ImageUpload>
      <form {...apiForm.formProps} className="flex flex-col gap-8">
        <ErrorSummary form={apiForm} labels={LABELS} />
        <Group title="Business">
          <div className={PAIR}>
            <Field label={LABELS.businessName} error={errors.businessName?.message}>
              <Input autoComplete="organization" {...form.register("businessName")} />
            </Field>
            <Field label={LABELS.legalName} error={errors.legalName?.message}>
              <Input {...form.register("legalName")} />
            </Field>
          </div>
          <div className={PAIR}>
            <ReferenceField
              name="profession"
              control={form.control}
              list={professions}
              toOption={toProfessionOption}
              error={errors.profession?.message}
              onChange={(value) => {
                // Hidden text would keep the form changed, with nothing to save.
                if (value !== OTHER_PROFESSION) form.resetField("professionOther");
              }}
            />
            {profession === OTHER_PROFESSION && (
              <Field label={LABELS.professionOther} error={errors.professionOther?.message}>
                <Input {...form.register("professionOther")} />
              </Field>
            )}
          </div>
          <div className={PAIR}>
            <Field label={LABELS.website} error={errors.website?.message}>
              <Input type="url" autoComplete="url" {...form.register("website")} />
            </Field>
            <Field label={LABELS.phone} error={errors.phone?.message}>
              <Input type="tel" autoComplete="tel" {...form.register("phone")} />
            </Field>
          </div>
        </Group>
        <Group title="Address">
          <Field label={LABELS.addressLine1} error={errors.addressLine1?.message}>
            <Input autoComplete="address-line1" {...form.register("addressLine1")} />
          </Field>
          <Field label={LABELS.addressLine2} error={errors.addressLine2?.message}>
            <Input autoComplete="address-line2" {...form.register("addressLine2")} />
          </Field>
          <div className={PAIR}>
            <Field label={LABELS.city} error={errors.city?.message}>
              <Input autoComplete="address-level2" {...form.register("city")} />
            </Field>
            <Field label={LABELS.region} error={errors.region?.message}>
              <Input autoComplete="address-level1" {...form.register("region")} />
            </Field>
          </div>
          <div className={PAIR}>
            <Field label={LABELS.postalCode} error={errors.postalCode?.message}>
              <Input autoComplete="postal-code" {...form.register("postalCode")} />
            </Field>
            <ReferenceField
              name="country"
              control={form.control}
              list={countries}
              toOption={toCountryOption}
              error={errors.country?.message}
            />
          </div>
        </Group>
        <Group title="Tax">
          <Field label={LABELS.taxId} error={errors.taxId?.message}>
            <Input {...form.register("taxId")} />
          </Field>
        </Group>
        <FormError form={apiForm} />
        <div className="flex flex-col gap-2 sm:flex-row">
          <SubmitButton isPending={apiForm.isPending} disabled={!isSetup && !isDirty}>
            {isSetup ? "Save and continue" : "Save changes"}
          </SubmitButton>
          {isSetup && (
            <Button variant="ghost" onClick={goOn}>
              Skip for now
            </Button>
          )}
        </div>
      </form>
      {unsavedPrompt}
    </>
  );
};

const FormSkeleton = () => (
  <div className="flex flex-col gap-8">
    <output className="sr-only">Loading</output>
    <Skeleton className="size-16" />
    {[6, 5, 1].map((fields) => (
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

export const BusinessForm = (setup: SetupProps) => {
  const business = useBusinessProfile();
  const countries = useCountries();
  const professions = useProfessions();

  const content = () => {
    if (business.data !== undefined) {
      return (
        <LoadedForm
          {...setup}
          profile={business.data}
          countries={countries}
          professions={professions}
        />
      );
    }
    if (business.isError) {
      return (
        <ErrorMessage
          error={business.error}
          action={
            <Button
              variant="outline"
              disabled={business.isFetching}
              focusableWhenDisabled
              onClick={() => void business.refetch()}
            >
              Retry
            </Button>
          }
        />
      );
    }
    return <FormSkeleton />;
  };

  return (
    <div className="flex flex-col gap-8">
      <p className="text-muted-foreground">
        These details appear on your proposals and contracts. All of them are optional.
      </p>
      {content()}
    </div>
  );
};
