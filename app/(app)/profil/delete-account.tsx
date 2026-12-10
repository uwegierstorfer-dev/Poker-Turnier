"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { deleteOwnAccount, type FormState } from "./actions";

export function DeleteAccountForm({ t }: { t: Dictionary }) {
  const [state, action] = useActionState(deleteOwnAccount, {} as FormState);
  const a = t.account;
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <p className="text-sm text-muted-foreground">{a.deleteHint}</p>
      <Field label={a.deleteConfirmLabel} htmlFor="delete_confirm">
        <Input id="delete_confirm" name="confirm" autoComplete="off" autoCapitalize="characters" placeholder={a.deleteWord} className="max-w-xs" />
      </Field>
      <div>
        <SubmitButton variant="danger" pendingText={t.common.saving}>
          {a.deleteButton}
        </SubmitButton>
      </div>
    </form>
  );
}
