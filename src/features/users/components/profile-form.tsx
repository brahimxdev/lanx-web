import { useEffect, useEffectEvent, useMemo } from "react";
import { Controller } from "react-hook-form";
import type { User } from "@/shared/api/session";
import { changedFields } from "@/shared/form/changed-fields";
import { FormError } from "@/shared/form/form-error";
import { SubmitButton } from "@/shared/form/submit-button";
import { useApiForm } from "@/shared/form/use-api-form";
import { useUnsavedChanges } from "@/shared/form/use-unsaved-changes";
import { Avatar } from "@/shared/ui/avatar";
import { Combobox } from "@/shared/ui/combobox";
import { Field } from "@/shared/ui/field";
import { Input } from "@/shared/ui/input";
import { toast } from "@/shared/ui/toast";
import { ImageUpload } from "@/shared/upload";
import { useUpdateProfile } from "../api";
import { type ProfileFields, profileSchema } from "../domain/profile-schema";
import { timezoneOptions } from "../domain/timezones";

const FIELDS = ["firstName", "lastName", "timezone"] as const;

const fieldsOf = ({ firstName, lastName, timezone }: User): ProfileFields => ({
  firstName,
  lastName: lastName ?? "",
  timezone,
});

export const ProfileForm = ({ user }: { readonly user: User }) => {
  const update = useUpdateProfile();
  const updatePhoto = useUpdateProfile();
  const options = useMemo(() => timezoneOptions(user.timezone), [user.timezone]);
  const apiForm = useApiForm({
    schema: profileSchema,
    defaultValues: fieldsOf(user),
    onSubmit: async (values) => {
      const changes = changedFields(values, dirtyFields);
      if (Object.keys(changes).length === 0) return;
      const sent = form.getValues();
      const saved = await update.mutateAsync(changes);
      showSaved(saved, sent);
      toast.success({ title: "Changes saved" });
    },
  });
  const { form } = apiForm;
  const { errors, dirtyFields, isDirty } = form.formState;
  const unsavedPrompt = useUnsavedChanges({ isDirty, isSaving: apiForm.isPending });

  /** Keeps what was typed and isn't saved, also while a save was running. */
  const showSaved = (saved: User, sent?: ProfileFields) => {
    const typed = form.getValues();
    const unsaved = FIELDS.filter(
      (name) => form.getFieldState(name).isDirty && typed[name] !== sent?.[name],
    );
    form.reset(fieldsOf(saved), { keepErrors: true, keepIsSubmitted: true });
    for (const name of unsaved) form.setValue(name, typed[name], { shouldDirty: true });
  };

  const showNewUser = useEffectEvent(showSaved);
  useEffect(() => showNewUser(user), [user]);

  return (
    <div className="flex flex-col gap-8">
      <ImageUpload
        purpose="avatar"
        hasImage={user.avatarUrl !== null}
        onUploaded={(avatarFileId) => updatePhoto.mutateAsync({ avatarFileId })}
        onRemove={() => updatePhoto.mutateAsync({ avatarFileId: null })}
      >
        <Avatar user={user} size="large" />
      </ImageUpload>
      <form {...apiForm.formProps} className="flex flex-col gap-6">
        <div className="grid items-start gap-x-4 gap-y-6 sm:grid-cols-2">
          <Field label="First name" error={errors.firstName?.message}>
            <Input autoComplete="given-name" {...form.register("firstName")} />
          </Field>
          <Field label="Last name (optional)" error={errors.lastName?.message}>
            <Input autoComplete="family-name" {...form.register("lastName")} />
          </Field>
        </div>
        <Field label="Email" description="Your email can’t be changed.">
          <Input type="email" value={user.email} disabled />
        </Field>
        <Field
          label="Timezone"
          description="Decides when something is due or overdue."
          error={errors.timezone?.message}
        >
          <Controller
            control={form.control}
            name="timezone"
            render={({ field }) => <Combobox {...field} options={options} />}
          />
        </Field>
        <FormError form={apiForm} />
        <SubmitButton
          isPending={apiForm.isPending}
          disabled={!isDirty}
          className="mt-2 sm:self-start"
        >
          Save changes
        </SubmitButton>
      </form>
      {unsavedPrompt}
    </div>
  );
};
