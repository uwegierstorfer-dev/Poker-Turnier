"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { verifyMfaChallenge, type MfaState } from "./actions";

export function MfaChallengeForm({ t, next }: { t: Dictionary["mfa"]; next: string }) {
  const [state, action] = useActionState(verifyMfaChallenge, {} as MfaState);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <input type="hidden" name="next" value={next} />
      <Field label={t.code} htmlFor="code" hint={t.codeHint}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          autoFocus
          required
          className="max-w-40 text-center font-mono text-lg tracking-widest"
        />
      </Field>
      <SubmitButton pendingText={t.verifying}>{t.verify}</SubmitButton>
    </form>
  );
}
