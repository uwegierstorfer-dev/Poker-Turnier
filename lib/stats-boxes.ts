import type { Dictionary } from "@/lib/i18n/types";

/** Boxen der Seite Auswertungen; Admins blenden einzelne für Benutzer aus (app_settings.stats_hidden). */
export const STAT_BOXES = [
  "summary",
  "attendance",
  "cycleWinners",
  "mostWins",
  "mostFinalTables",
  "mostPoints",
  "mostGames",
  "bestRate",
  "bestAverage",
  "longestStreak",
  "bestCycle",
  "mostRebuys",
  "allPlayers",
] as const;
export type StatBox = (typeof STAT_BOXES)[number];

/** Nur bekannte Boxen übernehmen (Formular und Datenbank). */
export function cleanHidden(values: readonly unknown[]): StatBox[] {
  return STAT_BOXES.filter((b) => values.includes(b));
}

/** Überschrift einer Box (wie auf der Seite Auswertungen). */
export function boxLabel(t: Dictionary, box: StatBox): string {
  const s = t.stats;
  const map: Record<StatBox, string> = {
    summary: s.boxSummary,
    attendance: s.attendancePerCycle,
    cycleWinners: s.cycleWinners,
    mostWins: s.mostWins,
    mostFinalTables: s.mostFinalTables,
    mostPoints: s.mostPoints,
    mostGames: s.mostGames,
    bestRate: s.bestRate,
    bestAverage: s.bestAverage,
    longestStreak: s.longestStreak,
    bestCycle: s.bestCycle,
    mostRebuys: s.mostRebuys,
    allPlayers: s.allPlayers,
  };
  return map[box];
}
