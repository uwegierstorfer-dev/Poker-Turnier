import type { Database } from "@/lib/database.types";
import type { Dictionary } from "@/lib/i18n/types";

type GameDayKind = Database["public"]["Tables"]["game_days"]["Row"]["kind"];
export type SpecialKind = Exclude<GameDayKind, "regular">;

/**
 * Sonderrunden (Reiter Finals: je Zyklus Finale, kleines Finale, Ladies' Table nebeneinander). Admins blenden einzelne
 * Runden für Benutzer aus (app_settings.rankings_hidden); ausgeblendete Runden fehlen für Benutzer auch im Archiv.
 */
export const SPECIAL_TABS = [
  { tab: "finals", kind: "final", param: "finals" },
  { tab: "small_finals", kind: "small_final", param: "kleines-finale" },
  { tab: "ladies", kind: "ladies", param: "damen" },
] as const satisfies readonly { tab: string; kind: SpecialKind; param: string }[];

export type SpecialTab = (typeof SPECIAL_TABS)[number]["tab"];

export function tabLabel(t: Dictionary, tab: SpecialTab): string {
  return { finals: t.gameDays.final, small_finals: t.gameDays.smallFinal, ladies: t.gameDays.ladies }[tab];
}

/** Für Benutzer ausgeblendet? Reguläre Spieltage sind nie ausgeblendet. */
export function kindHidden(hidden: readonly string[], kind: GameDayKind): boolean {
  const tab = SPECIAL_TABS.find((s) => s.kind === kind)?.tab;
  return tab ? hidden.includes(tab) : false;
}

/** Arten, die ein Benutzer nicht sehen darf (für Filter in Abfragen). */
export function hiddenKinds(hidden: readonly string[]): SpecialKind[] {
  return SPECIAL_TABS.filter((s) => hidden.includes(s.tab)).map((s) => s.kind);
}
