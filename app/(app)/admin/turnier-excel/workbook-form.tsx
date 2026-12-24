"use client";

import { useState } from "react";
import { Alert, Button, Field, Input, Select } from "@/components/ui";
import { formatDate } from "@/lib/format";
import type { Dictionary, Locale } from "@/lib/i18n/types";
import type { WorkbookCheck } from "@/lib/workbook/extend";

const URL_PATH = "/export/turnier-excel";
const fill = (text: string, v: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m));

/** Datei wählen → prüfen lassen → ergänzte Mappe herunterladen. */
export function WorkbookForm({ t, locale }: { t: Dictionary; locale: Locale }) {
  const w = t.workbook;
  const [file, setFile] = useState<File | null>(null);
  const [check, setCheck] = useState<WorkbookCheck | null>(null);
  const [assign, setAssign] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send(chosen: File, decisions?: Record<string, string>): Promise<Response | null> {
    const body = new FormData();
    body.set("file", chosen);
    if (decisions) body.set("assign", JSON.stringify(decisions));
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const res = await fetch(URL_PATH, { method: "POST", body });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && !res.redirected && type.includes(decisions ? "spreadsheetml" : "json")) return res;
      const message = type.includes("json") ? ((await res.json()) as { error?: string }).error : null;
      setError(message ?? w.errors.generic);
    } catch {
      // Safari meldet so auch eine Datei, die nach der Auswahl geändert wurde
      setError(w.errors.generic);
    } finally {
      setBusy(false);
    }
    return null;
  }

  async function choose(chosen: File | null) {
    setFile(chosen);
    setCheck(null);
    setAssign({});
    setError(null);
    setDone(null);
    if (!chosen) return;
    const res = await send(chosen);
    if (res) setCheck((await res.json()) as WorkbookCheck);
  }

  async function build() {
    if (!file || !check) return;
    const res = await send(file, Object.fromEntries(check.unknown.map((u) => [u.id, assign[u.id] ?? ""])));
    if (!res) return;
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = check.filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setDone(fill(w.done, { file: check.filename }));
  }

  return (
    <div className="flex flex-col gap-4">
      <Field label={w.file} htmlFor="workbook-file" hint={w.fileHint}>
        <Input
          id="workbook-file"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={busy}
          onChange={(e) => void choose(e.target.files?.[0] ?? null)}
        />
      </Field>
      <div aria-live="polite" className="flex flex-col gap-4">
        {busy ? <p className="text-sm text-muted-foreground">{w.working}</p> : null}
        {error ? <Alert tone="danger">{error}</Alert> : null}
        {done ? <Alert tone="success">{done}</Alert> : null}
        {check ? (
          <>
            <p className="text-sm">{fill(w.state, { cycle: check.cycle, day: check.lastDay })}</p>
            {check.days.length ? (
              <div className="text-sm">
                <h3 className="font-semibold">{w.adds}</h3>
                <ul className="mt-1 list-disc pl-5">
                  {check.days.map((d) => (
                    <li key={d.number}>
                      {fill(w.day, { n: d.number, date: formatDate(d.date, locale), count: d.participants })}
                      {d.waived ? ` ${w.waived}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <Alert tone="success">{w.upToDate}</Alert>
            )}
            {check.differences.length ? (
              <Alert tone="warning">
                <p className="font-medium">{w.differences}</p>
                <ul className="mt-1 list-disc pl-5">
                  {check.differences.slice(0, 15).map((d) => (
                    <li key={`${d.day}-${d.name}`}>{fill(w.difference, d)}</li>
                  ))}
                </ul>
                {check.differences.length > 15 ? <p className="mt-1">{fill(w.more, { n: check.differences.length - 15 })}</p> : null}
              </Alert>
            ) : null}
            {check.unknown.map((u) => (
              <Field key={u.id} label={fill(w.unknown, { name: u.nickname })} htmlFor={`assign-${u.id}`} hint={w.unknownHint}>
                <Select id={`assign-${u.id}`} value={assign[u.id] ?? ""} onChange={(e) => setAssign({ ...assign, [u.id]: e.target.value })}>
                  <option value="">{w.newRow}</option>
                  {check.freeNames.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            ))}
            {check.days.length ? (
              <div>
                <Button type="button" onClick={() => void build()} disabled={busy}>
                  {w.create}
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
