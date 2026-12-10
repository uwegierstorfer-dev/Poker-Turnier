/**
 * Punkteregel laut Spielanleitung (Stand 06.12.2026).
 * Ab 20 Teilnehmern wird eine Wildcard ausgespielt; dann sitzen 9 Spieler am Final Table.
 * Punkte = Grundpunkte + Zusatzpunkte für die Plätze 1 bis 4.
 */
export const WILDCARD_MIN_PARTICIPANTS = 20;

const WITH_WILDCARD = [13, 11, 9, 7, 5, 4, 3, 2, 1];
const WITHOUT_WILDCARD = [12, 10, 8, 6, 4, 3, 2, 1];

export function hasWildcard(participants: number): boolean {
  return participants >= WILDCARD_MIN_PARTICIPANTS;
}

/** Plätze am Final Table (mit Wildcard 9, sonst 8). */
export function finalTableSize(wildcard: boolean): number {
  return (wildcard ? WITH_WILDCARD : WITHOUT_WILDCARD).length;
}

/** Punkte für einen Platz; außerhalb des Final Tables oder ohne Platz 0. */
export function pointsFor(place: number | null | undefined, wildcard: boolean): number {
  if (!place || !Number.isInteger(place) || place < 1) return 0;
  return (wildcard ? WITH_WILDCARD : WITHOUT_WILDCARD)[place - 1] ?? 0;
}
