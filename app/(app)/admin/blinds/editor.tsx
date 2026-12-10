"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Button, Input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/types";
import type { Level } from "@/lib/timer";
import { saveTemplate, type TemplateState } from "../../timer/actions";

const initial: TemplateState = {};

/** Blindstruktur bearbeiten: Zeilen mit Small/Big Blind, Ante, Minuten oder Pause. */
export function TemplateEditor({ t, kind, levels: start }: { t: Dictionary; kind: string; levels: Level[] }) {
  const [state, action] = useActionState(saveTemplate, initial);
  const [levels, setLevels] = useState<Level[]>(start);
  const set = (i: number, patch: Partial<Level>) => setLevels((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const tt = t.timer.templates;
  let n = 0;
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.error ? <Alert tone="danger">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="levels" value={JSON.stringify(levels)} />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-2 py-1 font-medium">#</th>
              <th className="px-2 py-1 font-medium">{tt.sb}</th>
              <th className="px-2 py-1 font-medium">{tt.bb}</th>
              <th className="px-2 py-1 font-medium">{t.timer.ante}</th>
              <th className="px-2 py-1 font-medium">{tt.minutes}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {levels.map((l, i) => (
              <tr key={i} className={l.break ? "bg-muted/40" : undefined}>
                <td className="px-2 py-1 text-muted-foreground">{l.break ? "☕" : ++n}</td>
                {l.break ? (
                  <td colSpan={3} className="px-2 py-1 font-medium">
                    {t.timer.break}
                  </td>
                ) : (
                  (["sb", "bb", "ante"] as const).map((f) => (
                    <td key={f} className="px-1 py-1">
                      <Input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={l[f] ?? 0}
                        onChange={(e) => set(i, { [f]: num(e.target.value) })}
                        className="h-9 w-24"
                        aria-label={f}
                      />
                    </td>
                  ))
                )}
                <td className="px-1 py-1">
                  <Input
                    type="number"
                    min={1}
                    max={180}
                    inputMode="numeric"
                    value={l.minutes}
                    onChange={(e) => set(i, { minutes: num(e.target.value) })}
                    className="h-9 w-20"
                    aria-label={tt.minutes}
                  />
                </td>
                <td className="px-1 py-1 text-right">
                  <Button type="button" size="sm" variant="ghost" onClick={() => setLevels((ls) => ls.filter((_, k) => k !== i))} aria-label={tt.remove}>
                    ✕
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            setLevels((ls) => {
              const lastPlay = [...ls].reverse().find((l) => !l.break);
              return [...ls, { sb: (lastPlay?.sb ?? 0) * 2, bb: (lastPlay?.bb ?? 0) * 2, ante: lastPlay?.ante ?? 0, minutes: lastPlay?.minutes ?? 20 }];
            })
          }
        >
          + {tt.addLevel}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={() => setLevels((ls) => [...ls, { break: true, minutes: 20 }])}>
          + {tt.addBreak}
        </Button>
        <SubmitButton size="sm" pendingText={t.common.saving}>
          {t.common.save}
        </SubmitButton>
      </div>
    </form>
  );
}
