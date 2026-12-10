/**
 * Auswertungen aus den Ergebnissen regulärer, abgeschlossener Spieltage (Finale zählt nie).
 * Altdaten kennen nur Plätze mit Punkten; place = null heißt "dabei, ohne Punkte".
 */

export type StatRow = {
  player_id: string;
  game_day_id: string;
  cycle_id: string;
  cycle_label: string;
  cycle_number: number;
  day_number: number;
  played_on: string | null;
  participants: number | null;
  place: number | null;
  points: number;
  rebuys: number;
  lucky_loser: boolean;
};

export type Summary = {
  games: number;
  points: number;
  finalTables: number;
  wins: number;
  seconds: number;
  thirds: number;
  ftRate: number;
  avgPoints: number;
  rebuys: number;
  llGames: number;
  bestPlace: number | null;
  longestStreak: number;
};

/** Chronologische Reihenfolge: Zyklus, dann Spieltag. */
export function chronological<T extends Pick<StatRow, "cycle_number" | "day_number">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => a.cycle_number - b.cycle_number || a.day_number - b.day_number);
}

/** Längste Folge von Final Tables (Spieltage mit Punkten) über die eigenen Teilnahmen. */
export function longestStreak(rows: readonly StatRow[]): number {
  let best = 0;
  let run = 0;
  for (const r of chronological(rows)) {
    run = r.points > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function summarize(rows: readonly StatRow[]): Summary {
  const games = rows.length;
  const points = rows.reduce((s, r) => s + r.points, 0);
  const finalTables = rows.filter((r) => r.points > 0).length;
  const placed = rows.map((r) => r.place).filter((p): p is number => p != null);
  return {
    games,
    points,
    finalTables,
    wins: placed.filter((p) => p === 1).length,
    seconds: placed.filter((p) => p === 2).length,
    thirds: placed.filter((p) => p === 3).length,
    ftRate: games ? finalTables / games : 0,
    avgPoints: games ? points / games : 0,
    rebuys: rows.reduce((s, r) => s + r.rebuys, 0),
    llGames: rows.filter((r) => r.lucky_loser).length,
    bestPlace: placed.length ? Math.min(...placed) : null,
    longestStreak: longestStreak(rows),
  };
}

export function groupBy<T, K>(rows: readonly T[], key: (r: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const r of rows) {
    const k = key(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

/** Ranglistenplätze eines Zyklus wie public.standings: Punkte, dann Final Tables, sonst gleicher Platz. */
export function cycleRanks(rows: readonly StatRow[]): Map<string, number> {
  const totals = [...groupBy(rows, (r) => r.player_id)].map(([id, list]) => ({
    id,
    points: list.reduce((s, r) => s + r.points, 0),
    ft: list.filter((r) => r.points > 0).length,
  }));
  totals.sort((a, b) => b.points - a.points || b.ft - a.ft);
  const ranks = new Map<string, number>();
  totals.forEach((t, i) => {
    const prev = totals[i - 1];
    ranks.set(t.id, prev && prev.points === t.points && prev.ft === t.ft ? ranks.get(prev.id)! : i + 1);
  });
  return ranks;
}

export type CycleLine = { cycle_id: string; label: string; number: number; summary: Summary; rank: number | null; players: number };

/** Kennzahlen eines Spielers je Zyklus samt Ranglistenplatz (nur Zyklen mit Teilnahme). */
export function perCycle(all: readonly StatRow[], playerId: string): CycleLine[] {
  const lines: CycleLine[] = [];
  for (const [cycleId, rows] of groupBy(all, (r) => r.cycle_id)) {
    const mine = rows.filter((r) => r.player_id === playerId);
    if (!mine.length) continue;
    const ranks = cycleRanks(rows);
    const own = summarize(mine);
    lines.push({
      cycle_id: cycleId,
      label: mine[0].cycle_label,
      number: mine[0].cycle_number,
      summary: own,
      rank: own.points > 0 ? (ranks.get(playerId) ?? null) : null,
      players: new Set(rows.filter((r) => r.points > 0).map((r) => r.player_id)).size,
    });
  }
  return lines.sort((a, b) => a.number - b.number);
}

/** Platzverteilung: Plätze 1..n mit Punkten, dazu "ohne Punkte". */
export function placeDistribution(rows: readonly StatRow[]): { place: number | null; count: number }[] {
  const counts = groupBy(rows, (r) => r.place);
  const places = [...counts.keys()].filter((p): p is number => p != null).sort((a, b) => a - b);
  const out = places.map((p) => ({ place: p as number | null, count: counts.get(p)!.length }));
  const none = counts.get(null)?.length ?? 0;
  if (none) out.push({ place: null, count: none });
  return out;
}

export type Duel = {
  common: number;
  aAhead: number;
  bAhead: number;
  bothOut: number;
  aPoints: number;
  bPoints: number;
  days: { row: StatRow; a: number | null; b: number | null; winner: "a" | "b" | null }[];
};

/**
 * Head-to-Head an gemeinsamen Abenden. Wer einen Platz mit Punkten hat, liegt vor jemandem ohne;
 * haben beide keinen Platz, ist der Abend offen ("beide ohne Punkte").
 */
export function headToHead(a: readonly StatRow[], b: readonly StatRow[]): Duel {
  const byDay = new Map(b.map((r) => [r.game_day_id, r]));
  const days: Duel["days"] = [];
  for (const ra of chronological(a)) {
    const rb = byDay.get(ra.game_day_id);
    if (!rb) continue;
    const pa = ra.place;
    const pb = rb.place;
    const winner = pa == null && pb == null ? null : pb == null || (pa != null && pa < pb) ? "a" : pa == null || pb < pa ? "b" : null;
    days.push({ row: ra, a: pa, b: pb, winner });
  }
  return {
    common: days.length,
    aAhead: days.filter((d) => d.winner === "a").length,
    bAhead: days.filter((d) => d.winner === "b").length,
    bothOut: days.filter((d) => d.a == null && d.b == null).length,
    aPoints: days.reduce((s, d) => s + (d.row.points ?? 0), 0),
    bPoints: days.reduce((s, d) => s + (byDay.get(d.row.game_day_id)?.points ?? 0), 0),
    days,
  };
}

/** Häufigste Gegner eines Spielers mit Bilanz. */
export function topOpponents(all: readonly StatRow[], playerId: string, limit = 5) {
  const mine = all.filter((r) => r.player_id === playerId);
  const myDays = new Set(mine.map((r) => r.game_day_id));
  const others = groupBy(
    all.filter((r) => r.player_id !== playerId && myDays.has(r.game_day_id)),
    (r) => r.player_id,
  );
  return [...others]
    .map(([id, rows]) => ({ player_id: id, duel: headToHead(mine, rows) }))
    .sort((x, y) => y.duel.common - x.duel.common || y.duel.aAhead - x.duel.aAhead)
    .slice(0, limit);
}

export type Leader = { player_id: string; value: number; games: number };

/** Bestenliste je Kennzahl (bei Quoten mit Mindestzahl an Spielen). */
export function leaders(all: readonly StatRow[], metric: (s: Summary) => number, minGames = 1, limit = 10): Leader[] {
  return [...groupBy(all, (r) => r.player_id)]
    .map(([id, rows]) => {
      const s = summarize(rows);
      return { player_id: id, value: metric(s), games: s.games };
    })
    .filter((l) => l.games >= minGames && l.value > 0)
    .sort((a, b) => b.value - a.value || b.games - a.games)
    .slice(0, limit);
}

/** Zyklussieger (bei Gleichstand mehrere). */
export function cycleWinners(all: readonly StatRow[]) {
  return [...groupBy(all, (r) => r.cycle_id)]
    .map(([cycleId, rows]) => {
      const ranks = cycleRanks(rows);
      const winners = [...ranks].filter(([, rank]) => rank === 1).map(([id]) => id);
      const points = rows.filter((r) => r.player_id === winners[0]).reduce((s, r) => s + r.points, 0);
      return { cycle_id: cycleId, label: rows[0].cycle_label, number: rows[0].cycle_number, winners, points };
    })
    .sort((a, b) => b.number - a.number);
}

/** Teilnehmer je Spieltag (aus participants, sonst Zahl der Ergebniszeilen). */
export function attendance(all: readonly StatRow[]) {
  return chronological(
    [...groupBy(all, (r) => r.game_day_id)].map(([id, rows]) => ({
      game_day_id: id,
      cycle_number: rows[0].cycle_number,
      cycle_label: rows[0].cycle_label,
      day_number: rows[0].day_number,
      played_on: rows[0].played_on,
      count: rows[0].participants ?? rows.length,
    })),
  );
}
