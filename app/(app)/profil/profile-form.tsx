"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { updateOwnProfile, type FormState } from "./actions";

export function ProfileForm({ t, values }: { t: Dictionary; values: Record<string, string> }) {
  const [state, action] = useActionState(updateOwnProfile, {} as FormState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.auth.firstName} htmlFor="first_name">
          <Input id="first_name" name="first_name" maxLength={60} defaultValue={values.first_name} />
        </Field>
        <Field label={t.auth.lastName} htmlFor="last_name">
          <Input id="last_name" name="last_name" maxLength={60} defaultValue={values.last_name} />
        </Field>
        <Field label={t.auth.nickname} htmlFor="nickname" hint={t.auth.nicknameHint}>
          <Input id="nickname" name="nickname" maxLength={60} required defaultValue={values.nickname} />
        </Field>
        <Field label={t.auth.phone} htmlFor="phone">
          <Input id="phone" name="phone" type="tel" maxLength={30} defaultValue={values.phone} />
        </Field>
      </div>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}
