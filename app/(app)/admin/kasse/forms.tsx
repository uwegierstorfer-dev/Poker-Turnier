"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
import type { CashLock } from "@/lib/roles";
import { cn } from "@/lib/utils";
import { updateCashSettings, updateGameDayCash, type CashState } from "./actions";

const initial: CashState = {};

function Messages({ state }: { state: CashState }) {
  return (
    <div aria-live="polite">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </div>
  );
}

/** Absenden ohne automatisches Zurücksetzen, damit Eingaben nach einer Fehlermeldung stehen bleiben. */
function keepValues(action: (data: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => action(data));
  };
}

type Settings = {
  cycle_id: string;
  buy_in: number;
  final_fee: number;
  rebuy_fee: number;
  wildcard_fee: number;
  default_expenses: number;
  payout_1: number;
  payout_2: number;
  payout_3: number;
  payout_4: number;
  final_payout: number[];
};

/** Prozentwerte je Platz mit laufender Summe (muss 100 ergeben). */
function PercentFields({
  t,
  legend,
  hint,
  initial,
  field,
  readOnly,
}: {
  t: Dictionary;
  legend: string;
  hint?: string;
  initial: number[];
  field: (index: number) => { id: string; name: string };
  readOnly: boolean;
}) {
  const [percents, setPercents] = useState(initial.map(String));
  const c = t.gameDays.cashPage;
  const sum = percents.reduce((s, p) => s + (Number(p) || 0), 0);
  return (
    <fieldset>
      <legend className="mb-3 font-medium">{legend}</legend>
      {hint ? <p className="-mt-2 mb-3 text-sm text-muted-foreground">{hint}</p> : null}
      <div className={cn("grid grid-cols-2 gap-4", initial.length > 4 ? "sm:grid-cols-5" : "sm:grid-cols-4")}>
        {percents.map((p, i) => (
          <Field key={i} label={fmt(c.percentPlace, { n: i + 1 })} htmlFor={field(i).id}>
            <Input
              {...field(i)}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              step={1}
              required
              readOnly={readOnly}
              className="read-only:opacity-60"
              value={p}
              onChange={(e) => setPercents(percents.map((x, k) => (k === i ? e.target.value : x)))}
            />
          </Field>
        ))}
      </div>
      <p className={cn("mt-2 text-sm tabular-nums", sum === 100 ? "text-muted-foreground" : "font-semibold text-danger")}>
        {fmt(c.percentSum, { n: sum })}
      </p>
    </fieldset>
  );
}

/** `lock`: gesperrte Werte bleiben sichtbar, sind aber nicht änderbar (geprüft wird auf dem Server). */
export function CashSettingsForm({ t, values, lock }: { t: Dictionary; values: Settings; lock: CashLock }) {
  const [state, action, pending] = useActionState(updateCashSettings, initial);
  const c = t.gameDays.cashPage;
  const fees = [
    ["buy_in", c.buyIn],
    ["final_fee", c.finalFee],
    ["rebuy_fee", c.rebuyFee],
    ["wildcard_fee", c.wildcardFee],
  ] as const;
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-6" noValidate>
      {lock !== "none" ? <Alert tone="warning">{lock === "all" ? c.lockedAll : c.lockedFees}</Alert> : null}
      <Messages state={state} />
      <input type="hidden" name="cycle_id" value={values.cycle_id} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-medium">{c.perPlayer}</legend>
        {fees.map(([name, label]) => (
          <Field key={name} label={label} htmlFor={name}>
            <Input id={name} name={name} type="number" inputMode="numeric" min={0} max={1000} step={1} required readOnly={lock !== "none"} className="read-only:opacity-60" defaultValue={values[name]} />
          </Field>
        ))}
        <Field label={c.defaultExpenses} htmlFor="default_expenses" hint={c.defaultExpensesHint}>
          <Input
            id="default_expenses"
            name="default_expenses"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            required
            readOnly={lock === "all"}
            className="read-only:opacity-60"
            defaultValue={values.default_expenses}
          />
        </Field>
      </fieldset>
      <PercentFields
        t={t}
        legend={c.distribution}
        initial={[values.payout_1, values.payout_2, values.payout_3, values.payout_4]}
        field={(i) => ({ id: `payout_${i + 1}`, name: `payout_${i + 1}` })}
        readOnly={lock !== "none"}
      />
      <PercentFields
        t={t}
        legend={c.finalDistribution}
        hint={c.finalDistributionHint}
        initial={values.final_payout}
        field={(i) => ({ id: `final_payout_${i + 1}`, name: "final_payout" })}
        readOnly={lock === "all"}
      />
      {lock !== "all" ? (
        <div>
          <SubmitButton disabled={pending}>{pending ? t.common.saving : t.common.save}</SubmitButton>
        </div>
      ) : null}
    </form>
  );
}

type DayValues = { id: string; expenses: number; expenses_note: string; final_pot_waived: boolean; waive_reason: string };

export function GameDayCashForm({ t, values }: { t: Dictionary; values: DayValues }) {
  const [state, action, pending] = useActionState(updateGameDayCash, initial);
  const [waived, setWaived] = useState(values.final_pot_waived);
  const c = t.gameDays.cash;
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-4" noValidate>
      <Messages state={state} />
      <input type="hidden" name="id" value={values.id} />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <Field label={`${c.expenses} (€)`} htmlFor={`expenses-${values.id}`}>
          <Input id={`expenses-${values.id}`} name="expenses" type="number" inputMode="numeric" min={0} step={1} required defaultValue={values.expenses} />
        </Field>
        <Field label={`${c.expensesNote} (${t.common.optional})`} htmlFor={`expenses_note-${values.id}`}>
          <Input id={`expenses_note-${values.id}`} name="expenses_note" maxLength={300} defaultValue={values.expenses_note} />
        </Field>
      </div>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name="final_pot_waived"
          checked={waived}
          onChange={(e) => setWaived(e.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>{c.waive}</span>
      </label>
      <div hidden={!waived}>
        <Field label={c.reason} htmlFor={`waive_reason-${values.id}`}>
          <Input id={`waive_reason-${values.id}`} name="waive_reason" maxLength={300} required={waived} defaultValue={values.waive_reason} />
        </Field>
      </div>
      <div>
        <SubmitButton disabled={pending}>{pending ? t.common.saving : t.common.save}</SubmitButton>
      </div>
    </form>
  );
}
