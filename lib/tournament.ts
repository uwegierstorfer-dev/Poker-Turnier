/**
 * Rechenregeln für den Turnierabend laut Spielanleitung (Stand 06.12.2026):
 * Tischverteilung, Plätze aus der Ausscheide-Reihenfolge, Lucky-Loser-Berechtigung und Kasse.
 */

export const MAX_PER_TABLE = 8;
/** Bei so vielen verbleibenden Spielern wird von 3 auf 2 Tische reduziert. */
export const TWO_TABLES_AT = 16;
export const MAX_REBUYS = 2;
export const PAYOUT_FINAL = [25, 20, 15, 10, 5, 5, 5, 5, 5, 5];
export const FINAL_SIZE = 10;

/** Spieler je Tisch: höchstens 8 je Tisch, möglichst gleichmäßig, größere Tische zuerst (Tischregelung). */
export function tableSizes(players: number): number[] {
  if (players <= 0) return [];
  const tables = Math.ceil(players / MAX_PER_TABLE);
  const base = Math.floor(players / tables);
  const extra = players % tables;
  return Array.from({ length: tables }, (_, i) => base + (i < extra ? 1 : 0));
}

export type Seat = { player_id: string; table_no: number; seat_no: number };

/** Fisher-Yates mit austauschbarem Zufall (für Tests). */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Losung: Spieler zufällig auf Tische und Plätze verteilen.
 * oneTable: alle an einen Tisch (Final Table).
 */
export function drawSeats(playerIds: readonly string[], random: () => number = Math.random, oneTable = false): Seat[] {
  const order = shuffle(playerIds, random);
  const sizes = oneTable ? [order.length] : tableSizes(order.length);
  const seats: Seat[] = [];
  let k = 0;
  sizes.forEach((size, t) => {
    for (let s = 1; s <= size; s++) seats.push({ player_id: order[k++], table_no: t + 1, seat_no: s });
  });
  return seats;
}

/** Nachzügler (Late-Buy-In): an den Tisch mit den wenigsten aktiven Spielern, nächster freier Platz. */
export function lateSeat(active: readonly { table_no: number | null; seat_no: number | null }[]): { table_no: number; seat_no: number } {
  const tables = new Map<number, number[]>();
  for (const e of active) if (e.table_no) tables.set(e.table_no, [...(tables.get(e.table_no) ?? []), e.seat_no ?? 0]);
  if (tables.size === 0) return { table_no: 1, seat_no: 1 };
  const [table_no, seats] = [...tables.entries()].sort((a, b) => a[1].length - b[1].length || a[0] - b[0])[0];
  let seat_no = 1;
  while (seats.includes(seat_no)) seat_no++;
  return { table_no, seat_no };
}

export type EntryState = { player_id: string; out_seq: number | null; ll_winner?: boolean };

/** Noch im Turnier (nicht ausgeschieden). */
export function activeEntries<T extends EntryState>(entries: readonly T[]): T[] {
  return entries.filter((e) => e.out_seq == null);
}

/**
 * Plätze aus der Ausscheide-Reihenfolge: wer zuletzt ausscheidet, steht am weitesten vorn.
 * Der Wildcard-Gewinner steigt wieder ein (out_seq wird beim Einstieg gelöscht) und erhält so seinen Platz am Final Table.
 * Gibt null zurück, solange mehr als ein Spieler im Turnier ist.
 */
export function computePlaces(entries: readonly EntryState[]): Map<string, number> | null {
  const active = activeEntries(entries);
  if (entries.length === 0 || active.length !== 1) return null;
  const ordered = [...entries].sort((a, b) => (b.out_seq ?? Infinity) - (a.out_seq ?? Infinity));
  return new Map(ordered.map((e, i) => [e.player_id, i + 1]));
}

/**
 * Lucky-Loser-Berechtigung: wer ausscheidet, bevor von 3 auf 2 Tische reduziert wird
 * (also solange mehr als 16 Spieler im Turnier sind). Nur bei Wildcard-Abenden (ab 20 Teilnehmern).
 */
export function isLuckyLoserCandidate(participants: number, outSeq: number | null): boolean {
  return outSeq != null && outSeq <= participants - TWO_TABLES_AT;
}

/** Auszahlungen immer in 5-Euro-Schritten. */
export const PAYOUT_STEP = 5;

/**
 * Auszahlung je Platz, auf 5 € gerundet. Platz 1 gleicht die Rundung aus, damit nie mehr ausgezahlt wird als da ist;
 * was unter 5 € übrig bleibt (krumme Ausgaben), ist rest.
 */
export function splitPrize(total: number, percents: readonly number[]): { payouts: number[]; rest: number } {
  const available = Math.max(0, Math.floor(total / PAYOUT_STEP) * PAYOUT_STEP);
  let left = available;
  const others = percents.slice(1).map((p) => {
    const part = Math.min(left, Math.round((total * p) / 100 / PAYOUT_STEP) * PAYOUT_STEP);
    const value = Math.max(0, part);
    left -= value;
    return value;
  });
  return { payouts: percents.length ? [left, ...others] : [], rest: Math.max(0, total) - available };
}

export type Fees = { buy_in: number; final_fee: number; rebuy_fee: number; wildcard_fee: number };
export type CashCounts = { paid: number; rebuys: number; wildcard: number };
export type CashDay = { expenses: number; final_pot_waived: boolean };

/** Zähler aus dem Live-Betrieb: Es zählt nur, wer bezahlt hat. */
export function countEntries(entries: readonly { paid: boolean; rebuys: number; ll_played: boolean }[]): CashCounts {
  return {
    paid: entries.filter((e) => e.paid).length,
    rebuys: entries.reduce((s, e) => s + e.rebuys, 0),
    wildcard: entries.filter((e) => e.ll_played).length,
  };
}

/** Zähler aus den importierten Listen: Jeder Teilnehmer gilt als bezahlt. */
export function countResults(results: readonly { rebuys: number; lucky_loser: boolean }[]): CashCounts {
  return {
    paid: results.length,
    rebuys: results.reduce((s, r) => s + r.rebuys, 0),
    wildcard: results.filter((r) => r.lucky_loser).length,
  };
}

/**
 * Kasse eines Spieltags: Einnahmen = Ausgaben + Preisgeld + Finaltopf-Anteil.
 * Ausgaben mindern nur das Preisgeld. Verzichtet der Abend auf den Finaltopf, geht dessen Anteil ins Preisgeld.
 */
export function gameDayCash(fees: Fees, counts: CashCounts, day: CashDay, percents: readonly number[]) {
  const finalShare = counts.paid * fees.final_fee;
  const income = counts.paid * fees.buy_in + counts.rebuys * fees.rebuy_fee + counts.wildcard * fees.wildcard_fee + finalShare;
  const finalPot = day.final_pot_waived ? 0 : finalShare;
  const prize = income - finalPot - day.expenses;
  return { ...counts, income, expenses: day.expenses, finalPot, finalShare, prize, ...splitPrize(prize, percents) };
}

/** Platzierungen vergleichen: bessere beste Platzierung gewinnt, dann die zweitbeste usw.; mehr Platzierungen schlagen weniger. */
export function comparePlaces(a: readonly number[], b: readonly number[]): number {
  const sa = [...a].sort((x, y) => x - y);
  const sb = [...b].sort((x, y) => x - y);
  for (let i = 0; i < Math.max(sa.length, sb.length); i++) {
    if (sa[i] === undefined) return 1;
    if (sb[i] === undefined) return -1;
    if (sa[i] !== sb[i]) return sa[i] - sb[i];
  }
  return 0;
}

type FinalCandidate = { player_id: string; nickname: string; points: number; final_tables: number };

/**
 * Reihenfolge für die Finale-Einladung: Punkte, dann Final Tables, bei weiterem Gleichstand
 * die übrigen Platzierungen des Zyklus (comparePlaces), zuletzt alphabetisch.
 */
export function finalOrder<T extends FinalCandidate>(standings: readonly T[], places: ReadonlyMap<string, readonly number[]>): T[] {
  return standings
    .filter((s) => s.points > 0)
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.final_tables - a.final_tables ||
        comparePlaces(places.get(a.player_id) ?? [], places.get(b.player_id) ?? []) ||
        a.nickname.localeCompare(b.nickname, "de"),
    );
}

/**
 * Auswahl der ersten n nach finalOrder. Liegt an der Grenze ein Gleichstand vor, der auch nach den Platzierungen
 * besteht, entscheidet das Los: fixed sind sicher dabei, aus tied werden slots Spieler vom Admin ausgewählt.
 */
export function cutoffTie<T extends FinalCandidate>(
  ordered: readonly T[],
  places: ReadonlyMap<string, readonly number[]>,
  n: number,
): { fixed: T[]; tied: T[]; slots: number } {
  if (ordered.length <= n) return { fixed: [...ordered], tied: [], slots: 0 };
  const same = (a: T, b: T) =>
    a.points === b.points &&
    a.final_tables === b.final_tables &&
    comparePlaces(places.get(a.player_id) ?? [], places.get(b.player_id) ?? []) === 0;
  const edge = ordered[n - 1];
  if (!same(edge, ordered[n])) return { fixed: ordered.slice(0, n), tied: [], slots: 0 };
  const tied = ordered.filter((o) => same(o, edge));
  const fixed = ordered.slice(0, n).filter((o) => !tied.includes(o));
  return { fixed, tied, slots: n - fixed.length };
}
