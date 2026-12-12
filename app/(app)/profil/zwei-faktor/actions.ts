"use server";

import { revalidatePath } from "next/cache";
import { logAudit } from "@/lib/audit";
import { requireMember } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { isAdminRole } from "@/lib/roles";
import { normalizeTotpCode } from "@/lib/mfa";

export type EnrollState = { error?: string; factorId?: string; qr?: string; secret?: string; done?: boolean };

/**
 * Schritt 1: neuen TOTP-Faktor anlegen (unbestätigt) und QR-Code liefern.
 * Liegengebliebene unbestätigte Faktoren werden vorher entfernt, sonst scheitert ein neuer Versuch.
 */
export async function startEnroll(): Promise<EnrollState> {
  const t = await getDictionary();
  const { supabase, user } = await requireMember();
  if ((user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified")) return { error: t.mfa.errors.already };
  for (const f of user.factors ?? []) {
    if (f.factor_type === "totp" && f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    issuer: "Poker-Turnier",
    friendlyName: `Authenticator ${new Date().toISOString().slice(0, 16)}`,
  });
  if (error || !data) {
    console.error("2FA-Einrichtung fehlgeschlagen:", error?.code, error?.message);
    return { error: t.common.error };
  }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Schritt 2: ersten Code prüfen; bestätigt den Faktor und hebt die Sitzung auf aal2. */
export async function confirmEnroll(prev: EnrollState, formData: FormData): Promise<EnrollState> {
  const t = await getDictionary();
  const { supabase, user } = await requireMember();
  const factorId = String(formData.get("factor_id") ?? "");
  const code = normalizeTotpCode(String(formData.get("code") ?? ""));
  if (!code) return { ...prev, error: t.mfa.errors.format };
  if (!(user.factors ?? []).some((f) => f.id === factorId && f.factor_type === "totp")) return { error: t.common.error };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ...prev, error: t.mfa.errors.invalid };

  await logAudit(user.id, "mfa.enable", "profile", user.id);
  revalidatePath("/", "layout");
  return { done: true };
}

/** Zwei-Faktor abschalten: nur für Spieler; Admins brauchen sie (sonst ruhen ihre Rechte). */
export async function removeMfa(): Promise<void> {
  const { supabase, user, profile } = await requireMember();
  if (isAdminRole(profile.role)) return;
  for (const f of user.factors ?? []) {
    if (f.factor_type === "totp") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  // Die Sitzung steht danach noch auf aal2; neu anmelden lassen, damit Token und Faktorliste zusammenpassen.
  await supabase.auth.refreshSession();
  await logAudit(user.id, "mfa.disable", "profile", user.id);
  revalidatePath("/", "layout");
}
