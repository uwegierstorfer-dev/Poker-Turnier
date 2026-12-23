"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import { Alert, Button, Field, Textarea } from "@/components/ui";
import { REASON_MAX } from "@/lib/account-requests";
import type { Dictionary } from "@/lib/i18n/types";
import { decideRequest, type DecisionState } from "./actions";

type Item = { id: string; kind: "export" | "delete"; confirmText: string; allowed: boolean; info: ReactNode };

/** Offene Anträge; ein gemeinsamer Status, damit die Meldung nach dem Entscheiden stehen bleibt. */
export function OpenRequests({ t, items }: { t: Dictionary; items: Item[] }) {
  const [state, action, pending] = useActionState(decideRequest, {} as DecisionState);
  const submit = (item: Item) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const button = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const data = new FormData(e.currentTarget, button);
    if (item.kind === "delete" && data.get("decision") === "approved" && String(data.get("reason")).trim() && !window.confirm(item.confirmText)) return;
    startTransition(() => action(data));
  };
  return (
    <div className="flex flex-col">
      <div aria-live="polite">
        {state.error ? <Alert tone="danger" className="m-5">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success" className="m-5">{state.success}</Alert> : null}
      </div>
      {items.length ? (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-4 px-5 py-4">
              {item.info}
              {item.allowed ? (
                <form onSubmit={submit(item)} className="flex flex-col gap-3" noValidate>
                  <input type="hidden" name="id" value={item.id} />
                  <Field label={t.admin.decisionReason} htmlFor={`reason_${item.id}`} hint={t.admin.decisionHint}>
                    <Textarea id={`reason_${item.id}`} name="reason" maxLength={REASON_MAX} required className="max-w-xl" />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" name="decision" value="approved" variant={item.kind === "delete" ? "danger" : "primary"} disabled={pending}>
                      {item.kind === "delete" ? t.admin.approveDelete : t.admin.approveExport}
                    </Button>
                    <Button type="submit" name="decision" value="rejected" variant="secondary" disabled={pending}>
                      {t.admin.reject}
                    </Button>
                  </div>
                </form>
              ) : (
                <Alert tone="warning">{t.admin.requestNotAllowed}</Alert>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-5 py-6 text-sm text-muted-foreground">{t.admin.requestsNone}</p>
      )}
    </div>
  );
}
