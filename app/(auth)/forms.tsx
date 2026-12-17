"use client";

import Link from "next/link";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { PasswordInput } from "@/components/password-input";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { acceptInvitation, login, register, requestPasswordReset, updatePassword, type AuthState } from "./actions";

const initial: AuthState = {};
type T = Dictionary["auth"];

function PasswordFields({ t, labels }: { t: T; labels?: [string, string] }) {
  return (
    <>
      <Field label={labels?.[0] ?? t.password} htmlFor="password" hint={t.passwordRules}>
        <PasswordInput labels={{ show: t.showPassword, hide: t.hidePassword }} id="password" name="password" autoComplete="new-password" minLength={12} required />
      </Field>
      <Field label={labels?.[1] ?? t.passwordRepeat} htmlFor="password_confirm">
        <PasswordInput labels={{ show: t.showPassword, hide: t.hidePassword }} id="password_confirm" name="password_confirm" autoComplete="new-password" required />
      </Field>
    </>
  );
}

function ProfileFields({ t, fields, optional }: { t: T; fields?: Record<string, string>; optional: string }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`${t.firstName} (${optional})`} htmlFor="first_name">
          <Input id="first_name" name="first_name" autoComplete="given-name" maxLength={60} defaultValue={fields?.first_name} />
        </Field>
        <Field label={`${t.lastName} (${optional})`} htmlFor="last_name">
          <Input id="last_name" name="last_name" autoComplete="family-name" maxLength={60} defaultValue={fields?.last_name} />
        </Field>
      </div>
      <Field label={t.nickname} htmlFor="nickname" hint={t.nicknameHint}>
        <Input id="nickname" name="nickname" autoComplete="nickname" maxLength={60} required defaultValue={fields?.nickname} />
      </Field>
      <Field label={`${t.phone} (${optional})`} htmlFor="phone">
        <Input id="phone" name="phone" type="tel" autoComplete="tel" maxLength={30} defaultValue={fields?.phone} />
      </Field>
    </>
  );
}

function Consent({ t, privacyLabel }: { t: T; privacyLabel: string }) {
  return (
    <label className="flex items-start gap-2.5 text-sm text-muted-foreground">
      <input type="checkbox" name="consent" required className="mt-0.5 size-4 accent-[var(--primary)]" />
      <span>
        {t.privacyConsent}{" "}
        <Link href="/datenschutz" target="_blank" className="text-primary hover:underline">
          {privacyLabel}
        </Link>
      </span>
    </label>
  );
}

export function LoginForm({ t, next }: { t: T; next?: string }) {
  const [state, action] = useActionState(login, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label={t.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <Field label={t.password} htmlFor="password">
        <PasswordInput labels={{ show: t.showPassword, hide: t.hidePassword }} id="password" name="password" autoComplete="current-password" required />
      </Field>
      <div className="-mt-1 text-right text-sm">
        <Link href="/passwort-vergessen" className="text-primary hover:underline">
          {t.forgot}
        </Link>
      </div>
      <SubmitButton pendingText={t.loggingIn}>{t.login}</SubmitButton>
    </form>
  );
}

export function RegisterForm({ t, optional, privacyLabel }: { t: T; optional: string; privacyLabel: string }) {
  const [state, action] = useActionState(register, initial);
  if (state.success) return <Alert tone="success">{state.success}</Alert>;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <ProfileFields t={t} fields={state.fields} optional={optional} />
      <Field label={t.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <PasswordFields t={t} />
      <Consent t={t} privacyLabel={privacyLabel} />
      <SubmitButton pendingText={t.registering}>{t.registerButton}</SubmitButton>
    </form>
  );
}

export function ForgotPasswordForm({ t }: { t: T }) {
  const [state, action] = useActionState(requestPasswordReset, initial);
  if (state.success) return <Alert tone="success">{state.success}</Alert>;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <Field label={t.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <SubmitButton pendingText={t.sending}>{t.forgotButton}</SubmitButton>
    </form>
  );
}

export function NewPasswordForm({ t, saving }: { t: T; saving: string }) {
  const [state, action] = useActionState(updatePassword, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <PasswordFields t={t} labels={[t.newPassword, t.newPasswordRepeat]} />
      <SubmitButton pendingText={saving}>{t.newPasswordButton}</SubmitButton>
    </form>
  );
}

export function InvitationForm({
  t,
  optional,
  privacyLabel,
  saving,
  defaults,
}: {
  t: T;
  optional: string;
  privacyLabel: string;
  saving: string;
  defaults: Record<string, string>;
}) {
  const [state, action] = useActionState(acceptInvitation, initial);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <ProfileFields t={t} fields={state.fields ?? defaults} optional={optional} />
      <PasswordFields t={t} />
      <Consent t={t} privacyLabel={privacyLabel} />
      <SubmitButton pendingText={saving}>{t.inviteButton}</SubmitButton>
    </form>
  );
}
