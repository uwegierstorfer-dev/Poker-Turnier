/**
 * Regeln der Zwei-Faktor-Anmeldung (TOTP über Supabase Auth), rein und testbar.
 *
 * - Wer einen bestätigten Faktor hat, muss nach dem Passwort den Code eingeben (Sitzung aal1 → aal2).
 * - Admins und Super-Admins brauchen einen bestätigten Faktor; ohne ihn sind die Admin-Rechte ruhend.
 */
export type FactorLike = { factor_type: string; status: string };
export type MfaGate = "ok" | "challenge" | "setup";

export function hasVerifiedTotp(factors: readonly FactorLike[] | null | undefined): boolean {
  return (factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
}

/**
 * Was muss vor dem Zugriff passieren?
 * "challenge": Code eingeben (Faktor vorhanden, Sitzung noch aal1).
 * "setup": Admin ohne Faktor, Admin-Bereich erst nach Einrichtung.
 */
export function mfaGate(opts: { aal: string | null | undefined; factors: readonly FactorLike[] | null | undefined; adminRole: boolean }): MfaGate {
  const has = hasVerifiedTotp(opts.factors);
  if (has && opts.aal !== "aal2") return "challenge";
  if (opts.adminRole && !has) return "setup";
  return "ok";
}

/** Sechsstelliger Code aus der Authenticator-App; Leerzeichen sind erlaubt (z. B. „123 456“). */
export function normalizeTotpCode(input: string): string | null {
  const code = input.replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/** So lange (Sekunden) darf der Code nach dem ersten Anmeldeschritt eingegeben werden. */
export const MFA_WINDOW_SECONDS = 180;

/**
 * Restzeit für die Code-Eingabe, gerechnet ab dem letzten Anmeldeschritt der Sitzung (amr-Zeitstempel im Token, Sekunden).
 * Neu laden verlängert die Frist deshalb nicht. Ohne Zeitstempel gilt die Frist als abgelaufen.
 */
export function mfaSecondsLeft(methods: readonly (string | { timestamp: number })[] | null | undefined, nowMs: number): number {
  const last = Math.max(0, ...(methods ?? []).map((m) => (typeof m === "string" ? 0 : m.timestamp || 0)));
  const left = Math.ceil(last + MFA_WINDOW_SECONDS - nowMs / 1000);
  return Math.min(MFA_WINDOW_SECONDS, Math.max(0, left));
}
