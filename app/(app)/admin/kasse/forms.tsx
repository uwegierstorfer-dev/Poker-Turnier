"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { fmt } from "@/lib/i18n/types";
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
};

export function CashSettingsForm({ t, values }: { t: Dictionary; values: Settings }) {
  const [state, action, pending] = useActionState(updateCashSettings, initial);
  const [percents, setPercents] = useState([values.payout_1, values.payout_2, values.payout_3, values.payout_4].map(String));
  const c = t.gameDays.cashPage;
  const sum = percents.reduce((s, p) => s + (Number(p) || 0), 0);
  const fees = [
    ["buy_in", c.buyIn],
    ["final_fee", c.finalFee],
    ["rebuy_fee", c.rebuyFee],
    ["wildcard_fee", c.wildcardFee],
  ] as const;
  return (
    <form onSubmit={keepValues(action)} className="flex flex-col gap-6" noValidate>
      <Messages state={state} />
      <input type="hidden" name="cycle_id" value={values.cycle_id} />
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 font-medium">{c.perPlayer}</legend>
        {fees.map(([name, label]) => (
          <Field key={name} label={label} htmlFor={name}>
            <Input id={name} name={name} type="number" inputMode="numeric" min={0} max={1000} step={1} required defaultValue={values[name]} />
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
            defaultValue={values.default_expenses}
          />
        </Field>
      </fieldset>
      <fieldset>
        <legend className="mb-3 font-medium">{c.distribution}</legend>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {percents.map((p, i) => (
            <Field key={i} label={fmt(c.percentPlace, { n: i + 1 })} htmlFor={`payout_${i + 1}`}>
              <Input
                id={`payout_${i + 1}`}
                name={`payout_${i + 1}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                required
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
      <div>
        <SubmitButton disabled={pending}>{pending ? t.common.saving : t.common.save}</SubmitButton>
      </div>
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
        <Field label={`${c.expenses} (€)`} htmlFor="expenses">
          <Input id="expenses" name="expenses" type="number" inputMode="numeric" min={0} step={1} required defaultValue={values.expenses} />
        </Field>
        <Field label={`${c.expensesNote} (${t.common.optional})`} htmlFor="expenses_note">
          <Input id="expenses_note" name="expenses_note" maxLength={300} defaultValue={values.expenses_note} />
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
        <Field label={c.reason} htmlFor="waive_reason">
          <Input id="waive_reason" name="waive_reason" maxLength={300} required={waived} defaultValue={values.waive_reason} />
        </Field>
      </div>
      <div>
        <SubmitButton disabled={pending}>{pending ? t.common.saving : t.common.save}</SubmitButton>
      </div>
    </form>
  );
}
