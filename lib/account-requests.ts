import type { UserRole } from "@/lib/database.types";
import { canManage, isServiceRole } from "@/lib/roles";

/** Regeln für Anträge auf Datenauskunft und Kontolöschung (Antrag im Profil, Entscheidung durch Admins). */

export const REASON_MAX = 500;
/** So lange darf das Mitglied nach der Freigabe herunterladen. */
export const EXPORT_DAYS = 14;
/** Frist für die Antwort nach Art. 12 Abs. 3 DSGVO: ein Monat; die App rechnet vorsichtig mit 30 Tagen. */
export const ANSWER_DAYS = 30;

const DAY = 86_400_000;

/**
 * Spielleiter- und Timer-Konten sind Servicekonten: Auskunft und Löschung lassen sich dort nicht in der App beantragen.
 * Anfragen dazu laufen über den Verantwortlichen (Impressum); Super-Admins löschen sie direkt (`canDeleteAccount`).
 */
export const canRequestData = (role: UserRole) => !isServiceRole(role);

/** Ende der Download-Freigabe oder null, wenn nicht freigegeben. */
export function exportUntil(r: { kind: string; status: string; decided_at: string | null } | null | undefined): Date | null {
  if (!r || r.kind !== "export" || r.status !== "approved" || !r.decided_at) return null;
  return new Date(new Date(r.decided_at).getTime() + EXPORT_DAYS * DAY);
}

export function canDownload(r: Parameters<typeof exportUntil>[0], nowMs: number): boolean {
  const until = exportUntil(r);
  return !!until && nowMs < until.getTime();
}

export const answerDue = (createdAt: string) => new Date(new Date(createdAt).getTime() + ANSWER_DAYS * DAY);

/**
 * Wer darf entscheiden? Wie bei der Kontoverwaltung (Admins nur Benutzer, Super-Admins alle). Einzige Ausnahme:
 * Ein Super-Admin darf seine eigene Datenauskunft freigeben, weil sonst niemand über ihm steht. Die eigene Löschung nie.
 */
export function canDecide(actor: UserRole, target: UserRole, isSelf: boolean, kind: "export" | "delete"): boolean {
  if (isSelf) return actor === "superadmin" && kind === "export";
  return canManage(actor, target);
}
