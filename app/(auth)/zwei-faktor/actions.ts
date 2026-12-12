"use server";

import { redirect } from "next/navigation";
import { getDictionary } from "@/lib/i18n";
import { normalizeTotpCode } from "@/lib/mfa";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

export type MfaState = { error?: string };

/** Code zum vorhandenen Faktor prüfen; Erfolg hebt die Sitzung auf aal2. Supabase begrenzt die Versuche. */
export async function verifyMfaChallenge(_prev: MfaState, formData: FormData): Promise<MfaState> {
  const t = await getDictionary();
  const code = normalizeTotpCode(String(formData.get("code") ?? ""));
  if (!code) return { error: t.mfa.errors.format };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const factor = (user.factors ?? []).find((f) => f.factor_type === "totp" && f.status === "verified");
  if (!factor) redirect(safeNextPath(String(formData.get("next") ?? "")));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) {
    if (error.code?.includes("rate_limit") || error.message.toLowerCase().includes("rate limit")) return { error: t.auth.errors.rateLimit };
    return { error: t.mfa.errors.invalid };
  }
  redirect(safeNextPath(String(formData.get("next") ?? "")));
}
