"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import { cn } from "@/lib/utils";
import { expireMfaChallenge, verifyMfaChallenge, type MfaState } from "./actions";

export function MfaChallengeForm({ t, next, seconds }: { t: Dictionary["mfa"]; next: string; seconds: number }) {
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
      <Countdown t={t} seconds={seconds} />
      <SubmitButton pendingText={t.verifying}>{t.verify}</SubmitButton>
    </form>
  );
}

/** Restzeit der Code-Eingabe; bei 0 endet die Sitzung und die Anmeldung beginnt von vorn. */
function Countdown({ t, seconds }: { t: Dictionary["mfa"]; seconds: number }) {
  const [left, setLeft] = useState(seconds);
  const [, startTransition] = useTransition();
  const expired = useRef(false);

  useEffect(() => {
    // Gegen die Uhr rechnen: Hintergrund-Tabs drosseln Intervalle.
    const end = Date.now() + seconds * 1000;
    const tick = () => {
      const rest = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(rest);
      if (rest === 0 && !expired.current) {
        expired.current = true;
        startTransition(() => expireMfaChallenge());
      }
    };
    const timer = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [seconds]);

  const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <p role="timer" className={cn("text-sm tabular-nums", left <= 30 ? "font-semibold text-danger" : "text-muted-foreground")}>
      {left > 0 ? fmt(t.timeLeft, { time }) : t.timeUp}
    </p>
  );
}
