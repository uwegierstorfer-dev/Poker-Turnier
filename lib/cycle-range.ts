/**
 * Zeitraum eines Zyklus nach der Datumsänderung eines abgeschlossenen regulären Spieltags: erster bis letzter Spieltag.
 * Ein späteres Ende (Finale) bleibt stehen.
 */
export function cycleRange(
  current: { starts_on: string | null; ends_on: string | null },
  before: (string | null)[],
  after: (string | null)[],
): { starts_on: string | null; ends_on: string | null } {
  const sorted = (dates: (string | null)[]) => dates.filter((d): d is string => !!d).sort();
  const now = sorted(after);
  if (!now.length) return current;
  const lastBefore = sorted(before).at(-1) ?? "";
  const last = now[now.length - 1];
  const laterEnd = current.ends_on && current.ends_on > lastBefore && current.ends_on > last && lastBefore;
  return { starts_on: now[0], ends_on: laterEnd ? current.ends_on : last };
}
