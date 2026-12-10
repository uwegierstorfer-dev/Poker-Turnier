"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

/* Eine Datenreihe je Diagramm: Farbe = Gold der App, kein Legendenbedarf; Raster und Achsen zurückhaltend. */
const AXIS = { stroke: "var(--muted-foreground)", fontSize: 12 };
const GRID = "var(--border)";

type Point = { label: string; value: number; hint?: string };

function Tip({ active, payload, valueLabel }: { active?: boolean; payload?: { payload: Point }[]; valueLabel: string }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <div className="rounded-lg border border-border bg-card-raised px-3 py-2 text-xs shadow-lg">
      <p className="font-medium text-foreground">{p.hint ?? p.label}</p>
      <p className="text-muted-foreground">
        {valueLabel}: <span className="font-semibold text-foreground tabular-nums">{p.value.toLocaleString("de-DE")}</span>
      </p>
    </div>
  );
}

/** Säulen für eine Kennzahl (z. B. Punkte je Zyklus, Teilnehmer je Spieltag). */
export function BarsChart({ data, valueLabel, height = 220 }: { data: Point[]; valueLabel: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={valueLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="2 4" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<Tip valueLabel={valueLabel} />} />
          <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={36} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ranglistenplatz je Zyklus: Platz 1 oben (Achse umgekehrt). */
export function RankChart({ data, valueLabel, height = 220 }: { data: Point[]; valueLabel: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label={valueLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
          <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="2 4" />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: GRID }} interval="preserveStartEnd" minTickGap={8} />
          <YAxis reversed tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} domain={[1, "dataMax"]} />
          <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} content={<Tip valueLabel={valueLabel} />} />
          <Line
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            dot={{ r: 4, fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2 }}
            activeDot={{ r: 6 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
