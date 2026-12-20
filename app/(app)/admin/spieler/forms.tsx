"use client";

import { useActionState } from "react";
import { ConfirmSubmitButton, SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import { createPlayer, mergePlayers, updatePlayer, type FormState } from "./actions";

const initial: FormState = {};

function Messages({ state }: { state: FormState }) {
  return (
    <>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </>
  );
}

export function CreatePlayerForm({ t }: { t: Dictionary }) {
  const [state, action] = useActionState(createPlayer, initial);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate key={state.success}>
      <Messages state={state} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t.players.nickname} htmlFor="new_nickname" className="min-w-56 flex-1">
          <Input id="new_nickname" name="nickname" maxLength={60} required />
        </Field>
        <Field label={t.players.firstName} htmlFor="new_first_name" className="min-w-44 flex-1">
          <Input id="new_first_name" name="first_name" maxLength={60} autoComplete="off" />
        </Field>
        <Field label={t.players.lastName} htmlFor="new_last_name" className="min-w-44 flex-1">
          <Input id="new_last_name" name="last_name" maxLength={60} autoComplete="off" />
        </Field>
        <SubmitButton pendingText={t.common.saving}>{t.players.create}</SubmitButton>
      </div>
    </form>
  );
}

export function EditPlayerForm({
  t,
  values,
  accounts,
}: {
  t: Dictionary;
  values: { id: string; nickname: string; first_name: string; last_name: string; notes: string; is_active: boolean; profile_id: string };
  accounts: { id: string; label: string }[];
}) {
  const [state, action] = useActionState(updatePlayer, initial);
  // Schlüssel aus den gespeicherten Werten: nach dem Speichern zeigt das Formular den neuen Stand.
  return (
    <form action={action} className="flex flex-col gap-4" noValidate key={JSON.stringify(values)}>
      <Messages state={state} />
      <input type="hidden" name="id" value={values.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.players.nickname} htmlFor="nickname">
          <Input id="nickname" name="nickname" maxLength={60} required defaultValue={values.nickname} />
        </Field>
        <Field label={t.players.account} htmlFor="profile_id">
          <Select id="profile_id" name="profile_id" defaultValue={values.profile_id}>
            <option value="">{t.players.noAccount}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={`${t.players.firstName} (${t.common.optional})`} htmlFor="first_name">
          <Input id="first_name" name="first_name" maxLength={60} defaultValue={values.first_name} />
        </Field>
        <Field label={`${t.players.lastName} (${t.common.optional})`} htmlFor="last_name">
          <Input id="last_name" name="last_name" maxLength={60} defaultValue={values.last_name} />
        </Field>
        <Field label={`${t.players.notes} (${t.common.optional})`} htmlFor="notes" className="sm:col-span-2">
          <Textarea id="notes" name="notes" maxLength={500} defaultValue={values.notes} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={values.is_active} className="size-4 accent-[var(--primary)]" />
        {t.players.active}
      </label>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}

export function MergePlayerForm({
  t,
  source,
  others,
}: {
  t: Dictionary;
  source: { id: string; nickname: string };
  others: { id: string; nickname: string }[];
}) {
  const [state, action] = useActionState(mergePlayers, initial);
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <Messages state={state} />
      <p className="text-sm text-muted-foreground">{fmt(t.players.mergeHint, { name: source.nickname })}</p>
      <input type="hidden" name="source" value={source.id} />
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t.players.mergeTarget} htmlFor="target" className="min-w-56 flex-1">
          <Select id="target" name="target" defaultValue="" required>
            <option value="" disabled>
              {t.players.mergeChoose}
            </option>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nickname}
              </option>
            ))}
          </Select>
        </Field>
        <ConfirmSubmitButton variant="danger" confirmText={t.players.mergeConfirm} pendingText={t.common.saving}>
          {t.players.merge}
        </ConfirmSubmitButton>
      </div>
    </form>
  );
}
