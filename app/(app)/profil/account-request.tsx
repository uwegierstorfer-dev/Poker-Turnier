"use client";

import { startTransition, useActionState } from "react";
import { Alert, Button, Field, Input, Textarea } from "@/components/ui";
import { REASON_MAX } from "@/lib/account-requests";
import type { Dictionary } from "@/lib/i18n/types";
import { requestAccountAction, type FormState } from "./actions";

/** Antrag auf Datenauskunft oder Kontolöschung; Eingaben bleiben nach einer Fehlermeldung stehen. */
export function AccountRequestForm({ t, kind }: { t: Dictionary; kind: "export" | "delete" }) {
  const [state, action, pending] = useActionState(requestAccountAction, {} as FormState);
  const a = t.account;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="flex flex-col gap-3"
      noValidate
    >
      <div aria-live="polite">{state.error ? <Alert tone="danger">{state.error}</Alert> : null}</div>
      <input type="hidden" name="kind" value={kind} />
      <Field label={a.reason} htmlFor={`reason_${kind}`} hint={a.reasonHint}>
        <Textarea id={`reason_${kind}`} name="reason" maxLength={REASON_MAX} className="max-w-xl" />
      </Field>
      {kind === "delete" ? (
        <Field label={a.deleteConfirmLabel} htmlFor="delete_confirm">
          <Input id="delete_confirm" name="confirm" autoComplete="off" autoCapitalize="characters" placeholder={a.deleteWord} className="max-w-xs" />
        </Field>
      ) : null}
      <div>
        <Button type="submit" variant={kind === "delete" ? "danger" : "secondary"} disabled={pending} aria-busy={pending}>
          {pending ? t.common.saving : kind === "delete" ? a.deleteButton : a.exportRequest}
        </Button>
      </div>
    </form>
  );
}
