"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import { sendPushAction, type PushFormState } from "./actions";

export type DayOption = { id: string; label: string; date: string; time: string; final: boolean };
type Occasion = "new_day" | "reminder" | "final" | "custom";

const initial: PushFormState = {};
const fill = (text: string, v: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

/** Formular: Anlass wählen, Text wird vorbelegt und kann angepasst werden. */
export function PushForm({ t, days }: { t: Dictionary; days: DayOption[] }) {
  const [state, action] = useActionState(sendPushAction, initial);
  const p = t.push.admin;
  const start: Occasion = days.length ? "new_day" : "custom";
  const [occasion, setOccasion] = useState<Occasion>(start);
  const [dayId, setDayId] = useState(days[0]?.id ?? "");
  const template = (o: Occasion, id: string) => {
    const d = days.find((x) => x.id === id);
    const v = { title: d?.label ?? "", date: d?.date ?? "", time: d?.time ?? "" };
    if (o === "custom") return { title: "", body: "" };
    return { title: fill(p.templates[o].title, v), body: fill(p.templates[o].body, v) };
  };
  const [text, setText] = useState(() => template(start, days[0]?.id ?? ""));
  const choose = (o: Occasion, id: string) => {
    setOccasion(o);
    setDayId(id);
    setText(template(o, id));
  };
  const visibleDays = occasion === "final" ? days.filter((d) => d.final) : days;

  return (
    <form action={action} className="flex flex-col gap-4">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={p.occasion} htmlFor="push-occasion">
          <Select
            id="push-occasion"
            name="occasion"
            value={occasion}
            onChange={(e) => {
              const o = e.target.value as Occasion;
              const id = o === "final" ? (days.find((d) => d.final)?.id ?? "") : o === "custom" ? dayId : dayId || (days[0]?.id ?? "");
              choose(o, id);
            }}
          >
            {(["new_day", "reminder", "final", "custom"] as const).map((o) => (
              <option key={o} value={o} disabled={o !== "custom" && !(o === "final" ? days.some((d) => d.final) : days.length)}>
                {p.occasions[o]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={p.day} htmlFor="push-day" hint={occasion === "final" ? p.finalHint : occasion === "custom" ? p.customHint : undefined}>
          <Select id="push-day" name="day_id" value={dayId} onChange={(e) => choose(occasion, e.target.value)}>
            {occasion === "custom" ? <option value="">{p.noDay}</option> : null}
            {visibleDays.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} · {d.date}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={p.titleLabel} htmlFor="push-title">
        <Input id="push-title" name="title" maxLength={80} required value={text.title} onChange={(e) => setText({ ...text, title: e.target.value })} />
      </Field>
      <Field label={p.bodyLabel} htmlFor="push-body">
        <Textarea id="push-body" name="body" maxLength={300} rows={3} required value={text.body} onChange={(e) => setText({ ...text, body: e.target.value })} />
      </Field>
      <div>
        <SubmitButton pendingText={p.sending}>{occasion === "final" ? p.sendInvited : p.sendAll}</SubmitButton>
      </div>
    </form>
  );
}
