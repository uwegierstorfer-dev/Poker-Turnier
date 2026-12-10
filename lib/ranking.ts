/** Reine Hilfsfunktionen für Ranglisten (ohne Datenbank, testbar). */

export type Trend = "up" | "down" | "same" | "new";

/** Vergleicht den aktuellen Platz mit dem vorherigen Stand. */
export function trend(current: number, previous: number | undefined): { dir: Trend; diff: number } {
  if (previous === undefined) return { dir: "new", diff: 0 };
  if (current < previous) return { dir: "up", diff: previous - current };
  if (current > previous) return { dir: "down", diff: current - previous };
  return { dir: "same", diff: 0 };
}

/** Tag vor einem ISO-Datum (für den Stand vor dem letzten Spieltag). */
export function dayBefore(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
