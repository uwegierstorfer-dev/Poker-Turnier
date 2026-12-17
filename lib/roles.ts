import type { UserRole } from "@/lib/database.types";

/**
 * Rechte-Regeln für die Verwaltung von Konten.
 * - Admins verwalten nur normale Benutzer (freigeben, sperren, Daten ändern, einladen).
 * - Superadmins dürfen alles, außer sich selbst die Rolle zu nehmen oder sich zu sperren.
 */

export const ROLE_RANK: Record<UserRole, number> = { user: 0, timer: 0, admin: 1, superadmin: 2 };

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin" || role === "superadmin";
}

/** Timer-Konto: Gerät im Raum (iPad, Monitor, TV), sieht und bedient nur den Timer. */
export function isTimerRole(role: UserRole | null | undefined): boolean {
  return role === "timer";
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
  if (actor === "superadmin") return ["user", "timer", "admin", "superadmin"];
  if (actor === "admin") return ["user"];
  return [];
}

/** Darf `actor` die Rolle von `target` auf `next` ändern? */
export function canChangeRole(actor: UserRole, target: UserRole, next: UserRole, isSelf = false): boolean {
  return canManage(actor, target, isSelf) && assignableRoles(actor).includes(next);
}
