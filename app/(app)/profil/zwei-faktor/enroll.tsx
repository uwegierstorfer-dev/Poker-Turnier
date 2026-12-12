"use client";

import { useActionState, useState, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, ButtonLink, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { confirmEnroll, startEnroll, type EnrollState } from "./actions";

export function EnrollTotp({ t, saving }: { t: Dictionary["mfa"]; saving: string }) {
  const [started, setStarted] = useState<EnrollState>({});
  const [starting, startTransition] = useTransition();
  const [state, action] = useActionState(confirmEnroll, {} as EnrollState);

  if (state.done) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">{t.enabled}</Alert>
        <div>
          <ButtonLink href="/profil">{t.backToProfile}</ButtonLink>
        </div>
      </div>
    );
  }

  if (!started.factorId) {
    return (
      <div className="flex flex-col gap-4">
        {started.error ? <Alert tone="danger">{started.error}</Alert> : null}
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
          <li>{t.step1}</li>
          <li>{t.step2}</li>
          <li>{t.step3}</li>
        </ol>
        <div>
          <Button type="button" disabled={starting} onClick={() => startTransition(async () => setStarted(await startEnroll()))}>
            {starting ? saving : t.start}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      <input type="hidden" name="factor_id" value={started.factorId} />
      <p className="text-sm text-muted-foreground">{t.scan}</p>
      {/* QR-Code kommt von Supabase als data:image/svg+xml (CSP img-src erlaubt data:) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={started.qr} alt={t.qrAlt} width={200} height={200} className="rounded-lg bg-white p-2" />
      <details className="text-sm">
        <summary className="cursor-pointer text-primary">{t.manual}</summary>
        <code className="mt-2 block break-all rounded bg-muted px-2 py-1 font-mono text-xs">{started.secret}</code>
      </details>
      <Field label={t.code} htmlFor="code" hint={t.codeHint}>
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9 ]*"
          maxLength={7}
          required
          className="max-w-40 text-center font-mono text-lg tracking-widest"
        />
      </Field>
      <div>
        <SubmitButton pendingText={t.verifying}>{t.confirm}</SubmitButton>
      </div>
    </form>
  );
}
