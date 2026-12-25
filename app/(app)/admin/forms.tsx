"use client";

import { PasswordInput } from "@/components/password-input";
import { useActionState } from "react";
import { ConfirmSubmitButton, SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input, Select } from "@/components/ui";
import type { UserRole } from "@/lib/database.types";
import type { Dictionary } from "@/lib/i18n/types";
import { deleteServiceAccount, inviteUser, updateMailSettings, updateOperator, updateSettings, updateRankingTabs, updateStatsBoxes, updateUser, type FormState } from "./actions";

const initial: FormState = {};

function Messages({ state }: { state: FormState }) {
  return (
    <>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </>
  );
}

export function InviteForm({ t, roles }: { t: Dictionary; roles: UserRole[] }) {
  const [state, action] = useActionState(inviteUser, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate key={state.success}>
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-[2fr_1.5fr_1fr]">
        <Field label={t.auth.email} htmlFor="invite_email">
          <Input id="invite_email" name="email" type="email" required />
        </Field>
        <Field label={`${t.auth.nickname} (${t.common.optional})`} htmlFor="invite_nickname">
          <Input id="invite_nickname" name="nickname" maxLength={60} />
        </Field>
        <Field label={t.admin.role} htmlFor="invite_role">
          <Select id="invite_role" name="role" defaultValue="user">
            {roles.map((r) => (
              <option key={r} value={r}>
                {t.roles[r]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div>
        <SubmitButton pendingText={t.auth.sending}>{t.admin.invite}</SubmitButton>
      </div>
    </form>
  );
}

/** Servicekonto löschen, mit Sicherheitsabfrage. */
export function DeleteServiceAccountForm({ t, id, confirmText }: { t: Dictionary; id: string; confirmText: string }) {
  const [state, action] = useActionState(deleteServiceAccount, initial);
  return (
    <form action={action} className="flex flex-col items-start gap-4">
      <Messages state={state} />
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmitButton variant="danger" confirmText={confirmText} pendingText={t.common.saving}>
        {t.admin.deleteService}
      </ConfirmSubmitButton>
    </form>
  );
}

export function EditUserForm({
  t,
  roles,
  values,
}: {
  t: Dictionary;
  roles: UserRole[];
  values: { id: string; first_name: string; last_name: string; nickname: string; phone: string; role: UserRole };
}) {
  const [state, action] = useActionState(updateUser, initial);
  const roleOptions = roles.includes(values.role) ? roles : [values.role, ...roles];
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Messages state={state} />
      <input type="hidden" name="id" value={values.id} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.auth.firstName} htmlFor="first_name">
          <Input id="first_name" name="first_name" maxLength={60} defaultValue={values.first_name} />
        </Field>
        <Field label={t.auth.lastName} htmlFor="last_name">
          <Input id="last_name" name="last_name" maxLength={60} defaultValue={values.last_name} />
        </Field>
        <Field label={t.auth.nickname} htmlFor="nickname">
          <Input id="nickname" name="nickname" maxLength={60} defaultValue={values.nickname} />
        </Field>
        <Field label={t.auth.phone} htmlFor="phone">
          <Input id="phone" name="phone" type="tel" maxLength={30} defaultValue={values.phone} />
        </Field>
        <Field label={t.admin.role} htmlFor="role">
          <Select id="role" name="role" defaultValue={values.role} disabled={roles.length <= 1}>
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {t.roles[r]}
              </option>
            ))}
          </Select>
          {roles.length <= 1 ? <input type="hidden" name="role" value={values.role} /> : null}
        </Field>
      </div>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}

export function SettingsForm({
  t,
  values,
}: {
  t: Dictionary;
  values: { club_name: string; venue: string; default_locale: string };
}) {
  const [state, action] = useActionState(updateSettings, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.admin.clubName} htmlFor="club_name" hint={t.admin.clubNameHint}>
          <Input id="club_name" name="club_name" maxLength={60} required defaultValue={values.club_name} />
        </Field>
        <Field label={`${t.admin.venue} (${t.common.optional})`} htmlFor="venue">
          <Input id="venue" name="venue" maxLength={120} defaultValue={values.venue} />
        </Field>
        <Field label={t.admin.defaultLocale} htmlFor="default_locale">
          <Select id="default_locale" name="default_locale" defaultValue={values.default_locale}>
            <option value="de">{t.common.german}</option>
            <option value="en">{t.common.english}</option>
          </Select>
        </Field>
      </div>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}

type OperatorValues = { operator_name: string; operator_street: string; operator_city: string; operator_email: string; operator_phone: string };

export function OperatorForm({ t, values }: { t: Dictionary; values: OperatorValues }) {
  const [state, action] = useActionState(updateOperator, initial);
  const l = t.legal.operator;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={l.name} htmlFor="operator_name" hint={l.nameHint}>
          <Input id="operator_name" name="operator_name" maxLength={120} autoComplete="name" defaultValue={state.values?.operator_name ?? values.operator_name} />
        </Field>
        <Field label={l.email} htmlFor="operator_email">
          <Input id="operator_email" name="operator_email" type="email" maxLength={200} defaultValue={state.values?.operator_email ?? values.operator_email} />
        </Field>
        <Field label={l.street} htmlFor="operator_street">
          <Input id="operator_street" name="operator_street" maxLength={120} autoComplete="street-address" defaultValue={state.values?.operator_street ?? values.operator_street} />
        </Field>
        <Field label={l.city} htmlFor="operator_city">
          <Input id="operator_city" name="operator_city" maxLength={120} defaultValue={state.values?.operator_city ?? values.operator_city} />
        </Field>
        <Field label={`${l.phone} (${t.common.optional})`} htmlFor="operator_phone">
          <Input id="operator_phone" name="operator_phone" type="tel" maxLength={40} defaultValue={state.values?.operator_phone ?? values.operator_phone} />
        </Field>
      </div>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}

export function MailSettingsForm({
  t,
  values,
  hasPassword,
}: {
  t: Dictionary;
  values: { smtp_host: string; smtp_port: string; smtp_secure: boolean; smtp_user: string; from_name: string; from_email: string };
  hasPassword: boolean;
}) {
  const [state, action] = useActionState(updateMailSettings, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Messages state={state} />
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label={t.admin.smtpHost} htmlFor="smtp_host">
          <Input id="smtp_host" name="smtp_host" placeholder="smtp.hostinger.com" defaultValue={values.smtp_host} />
        </Field>
        <Field label={t.admin.smtpPort} htmlFor="smtp_port">
          <Input id="smtp_port" name="smtp_port" inputMode="numeric" placeholder="465" defaultValue={values.smtp_port} />
        </Field>
        <Field label={t.admin.smtpUser} htmlFor="smtp_user">
          <Input id="smtp_user" name="smtp_user" autoComplete="off" defaultValue={values.smtp_user} />
        </Field>
        <Field
          label={t.admin.smtpPassword}
          htmlFor="smtp_password"
          hint={hasPassword ? `${t.admin.smtpPasswordSet} ${t.admin.smtpPasswordKeep}` : undefined}
        >
          <PasswordInput labels={{ show: t.auth.showPassword, hide: t.auth.hidePassword }} id="smtp_password" name="smtp_password" autoComplete="new-password" />
        </Field>
        <Field label={t.admin.fromName} htmlFor="from_name">
          <Input id="from_name" name="from_name" defaultValue={values.from_name} />
        </Field>
        <Field label={t.admin.fromEmail} htmlFor="from_email">
          <Input id="from_email" name="from_email" type="email" defaultValue={values.from_email} />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="smtp_secure" defaultChecked={values.smtp_secure} className="size-4 accent-[var(--primary)]" />
        {t.admin.smtpSecure}
      </label>
      <div>
        <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}

/** Häkchen = Box ist für Benutzer sichtbar. */
export function StatsBoxesForm({ t, boxes }: { t: Dictionary; boxes: { key: string; label: string; visible: boolean }[] }) {
  return <VisibilityForm t={t} boxes={boxes} submit={updateStatsBoxes} />;
}

export function RankingTabsForm({ t, boxes }: { t: Dictionary; boxes: { key: string; label: string; visible: boolean }[] }) {
  return <VisibilityForm t={t} boxes={boxes} submit={updateRankingTabs} />;
}

/** Häkchen-Liste „für Benutzer sichtbar“ (Auswertungs-Boxen, Ranglisten-Reiter). */
function VisibilityForm({
  t,
  boxes,
  submit,
}: {
  t: Dictionary;
  boxes: { key: string; label: string; visible: boolean }[];
  submit: (prev: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, action] = useActionState(submit, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <Messages state={state} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {boxes.map((b) => (
          <label key={b.key} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
            <input type="checkbox" name={`show_${b.key}`} defaultChecked={b.visible} className="size-4 accent-[var(--primary)]" />
            {b.label}
          </label>
        ))}
      </div>
      <div>
        <SubmitButton>{t.common.save}</SubmitButton>
      </div>
    </form>
  );
}
