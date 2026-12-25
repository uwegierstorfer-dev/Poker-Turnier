import type { AccountStatus, CycleStatusType, GameDayStatusType, UserRole } from "@/lib/database.types";

/**
 * Rechte-Regeln für die Verwaltung von Konten.
 * - Admins verwalten nur normale Benutzer (freigeben, sperren, Daten ändern, einladen).
 * - Superadmins dürfen alles, außer sich selbst die Rolle zu nehmen oder sich zu sperren.
 */

export const ROLE_RANK: Record<UserRole, number> = { user: 0, timer: 0, director: 0, admin: 1, superadmin: 2 };

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "superadmin";
}

/** Timer-Konto: Gerät im Raum (iPad, Monitor, TV), sieht und bedient nur den Timer. */
export function isTimerRole(role: UserRole | null | undefined): boolean {
  return role === "timer";
}

/** Spielleiter: führt durch den Abend, sieht sonst alles wie ein Benutzer; kein Spieler am Konto. */
export function isDirectorRole(role: UserRole | null | undefined): boolean {
  return role === "director";
}

/** Servicekonten (Spielleiter, Timer): ohne Spieler, ohne Datenanträge in der App. */
export function isServiceRole(role: UserRole | null | undefined): boolean {
  return isDirectorRole(role) || isTimerRole(role);
}

/** Direkt löschen dürfen nur Super-Admins und nur Servicekonten; alle anderen Konten laufen über den Löschantrag. */
export function canDeleteAccount(actor: UserRole, target: UserRole, isSelf = false): boolean {
  return !isSelf && actor === "superadmin" && isServiceRole(target);
}

/** Darf `actor` das Konto mit Rolle `target` bearbeiten (Status, Stammdaten)? */
export function canManage(actor: UserRole, target: UserRole, isSelf = false): boolean {
  if (isSelf) return false;
  if (actor === "superadmin") return true;
  if (actor === "admin") return target === "user";
  return false;
}

/** Welche Rollen darf `actor` vergeben (Einladung oder Rollenwechsel)? */
export function assignableRoles(actor: UserRole): UserRole[] {
  if (actor === "superadmin") return ["user", "timer", "director", "admin", "superadmin"];
  if (actor === "admin") return ["user"];
  return [];
}

/** Darf `actor` die Rolle von `target` auf `next` ändern? */
export function canChangeRole(actor: UserRole, target: UserRole, next: UserRole, isSelf = false): boolean {
  return canManage(actor, target, isSelf) && assignableRoles(actor).includes(next);
}

/**
 * Abgeschlossene Spieltage und alles in abgeschlossenen Zyklen ändern nur Super-Admins.
 * Laufende und geplante Spieltage des laufenden Zyklus ändern alle Admins.
 */
export function canEditDay(actor: UserRole, dayStatus: GameDayStatusType, cycleStatus: CycleStatusType | null | undefined): boolean {
  if (actor === "superadmin") return true;
  return actor === "admin" && dayStatus !== "closed" && cycleStatus !== "closed";
}

/**
 * Spieltag durchführen (Anmeldungen, Start, Live-Erfassung, Abschluss): wie `canEditDay`, dazu Spielleiter bei geplanten und
 * laufenden Spieltagen. Termin, Löschen, Finale anlegen und Nachrücker bleiben bei `canEditDay`.
 */
export function canRunDay(actor: UserRole, dayStatus: GameDayStatusType, cycleStatus: CycleStatusType | null | undefined): boolean {
  if (isDirectorRole(actor)) return dayStatus !== "closed" && cycleStatus !== "closed";
  return canEditDay(actor, dayStatus, cycleStatus);
}

/** Ein schon eingetragenes Datum ändern nur Super-Admins; ein fehlendes (z. B. beim Finale) trägt jeder Admin ein. */
export function canChangeDate(actor: UserRole, current: string | null, next: string): boolean {
  return actor === "superadmin" || (actor === "admin" && (!current || current === next));
}

export type CashLock = "none" | "fees" | "all";

/**
 * Welche Kassenwerte eines Zyklus für `actor` gesperrt sind. Gebühren und Verteilung wirken rückwirkend: Sobald ein
 * Spieltag abgeschlossen ist, ändern sie nur Super-Admins. Mit dem Finale oder dem Zyklus ist alles abgeschlossen.
 */
export function cashLock(actor: UserRole, cycleStatus: CycleStatusType, days: { kind: string; status: GameDayStatusType }[]): CashLock {
  if (actor === "superadmin") return "none";
  if (actor !== "admin" || cycleStatus === "closed") return "all";
  const closed = days.filter((d) => d.status === "closed");
  if (closed.some((d) => d.kind === "final")) return "all";
  return closed.some((d) => d.kind === "regular") ? "fees" : "none";
}

type Approvable = { status: AccountStatus; approved_at: string | null; email_confirmed_at: string | null };

/** Freigeben geht erst, wenn die Person ihre E-Mail-Adresse bestätigt hat. */
export function canApprove(p: Approvable): boolean {
  return p.status === "pending" && !!p.email_confirmed_at;
}

/** Entsperren ist keine Freigabe: Nie freigegebene Konten warten danach wieder. */
export function statusAfterUnblock(p: Approvable): AccountStatus {
  return p.approved_at ? "active" : "pending";
}
