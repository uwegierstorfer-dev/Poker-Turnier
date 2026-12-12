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
