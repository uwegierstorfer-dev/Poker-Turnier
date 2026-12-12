"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PRIVACY_VERSION } from "@/lib/legal";
import { getDictionary, LOCALE_COOKIE, type Dictionary } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n";
import { loginFailureReason } from "@/lib/login-failure-reason";
import { logLoginFailure } from "@/lib/login-failures";
import { hasVerifiedTotp } from "@/lib/mfa";
import { passwordIssues } from "@/lib/password";
import { pwnedCount } from "@/lib/pwned";
import { getSiteUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

export type AuthState = { error?: string; success?: string; fields?: Record<string, string> };

function translateAuthError(t: Dictionary, error: { message: string; code?: string }): string {
  const e = t.auth.errors;
  const code = error.code ?? "";
  const msg = error.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return e.invalidCredentials;
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return e.notConfirmed;
  if (code === "user_banned" || msg.includes("banned")) return t.auth.blocked;
  if (code.includes("rate_limit") || msg.includes("rate limit")) return e.rateLimit;
  if (code === "weak_password") return e.weak;
  if (code === "same_password") return e.samePassword;
  if (code === "user_already_exists" || code === "email_exists") return e.exists;
  if (msg.includes("sending") && msg.includes("email")) return e.mail;
  console.error("Supabase-Auth-Fehler:", code || "(ohne Code)", error.message);
  return t.common.error;
}

/** Prüft die Passwortregeln und Datenlecks; gibt die erste Fehlermeldung zurück. */
async function checkNewPassword(t: Dictionary, pw: string, confirm: string): Promise<string | null> {
  const issue = passwordIssues(pw)[0];
  if (issue) return t.auth.errors[issue];
  if (pw !== confirm) return t.auth.errors.mismatch;
  if (await pwnedCount(pw)) return t.auth.errors.pwned;
  return null;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

const profileSchema = z.object({
  first_name: z.string().max(60),
  last_name: z.string().max(60),
  nickname: z.string().min(1).max(60),
  phone: z.string().max(30).regex(/^[+0-9 ()/-]*$/),
});

function profileError(t: Dictionary, err: z.ZodError): string {
  const path = err.issues[0]?.path[0];
  if (path === "nickname") return t.auth.errors.nickname;
  if (path === "phone") return t.auth.errors.phone;
  return t.auth.errors.tooLong;
}

async function rememberLocale(locale: string) {
  if (locale === "de" || locale === "en") {
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getDictionary();
  const fields = { email: str(formData, "email") };
  const email = z.email().safeParse(fields.email.toLowerCase());
  if (!email.success) return { error: t.auth.errors.email, fields };
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: t.auth.errors.passwordRequired, fields };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.data, password });
  if (error) {
    await logLoginFailure(email.data, loginFailureReason(error));
    return { error: translateAuthError(t, error), fields };
  }

  const { data: profile } = await supabase.from("profiles").select("locale, status").eq("id", data.user.id).maybeSingle();
  if (profile?.status === "blocked") {
    await supabase.auth.signOut();
    await logLoginFailure(email.data, "blocked");
    return { error: t.auth.blocked, fields };
  }
  if (profile) await rememberLocale(profile.locale);
  const target = profile?.status === "pending" ? "/freigabe" : safeNextPath(str(formData, "next"));
  // Mit eingerichteter Zwei-Faktor-Anmeldung folgt der Code; erst danach gilt die Sitzung voll (aal2).
  if (hasVerifiedTotp(data.user.factors)) redirect(`/zwei-faktor?next=${encodeURIComponent(target)}`);
  redirect(target);
}

/** Zeitpunkt und Fassung der zur Kenntnis genommenen Datenschutzerklärung (nur der Server schreibt das). */
async function recordPrivacyAck(userId: string) {
  await createAdminClient()
    .from("profiles")
    .update({ privacy_accepted_at: new Date().toISOString(), privacy_version: PRIVACY_VERSION })
    .eq("id", userId);
}

export async function register(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getDictionary();
  const fields = {
    first_name: str(formData, "first_name"),
    last_name: str(formData, "last_name"),
    nickname: str(formData, "nickname"),
    phone: str(formData, "phone"),
    email: str(formData, "email"),
  };
  const email = z.email().safeParse(fields.email.toLowerCase());
  if (!email.success) return { error: t.auth.errors.email, fields };
  const profile = profileSchema.safeParse(fields);
  if (!profile.success) return { error: profileError(t, profile.error), fields };
  if (formData.get("consent") !== "on") return { error: t.auth.errors.consent, fields };
  const pwError = await checkNewPassword(t, String(formData.get("password") ?? ""), String(formData.get("password_confirm") ?? ""));
  if (pwError) return { error: pwError, fields };

  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { data: signUp, error } = await supabase.auth.signUp({
    email: email.data,
    password: String(formData.get("password")),
    options: {
      emailRedirectTo: `${siteUrl}/auth/callback?next=/freigabe`,
      // Nur Stammdaten; Status und Rolle setzt ausschließlich der Server bzw. ein Admin.
      data: { ...profile.data, locale: await getLocale() },
    },
  });
  if (error) return { error: translateAuthError(t, error), fields };
  // Kenntnisnahme der Datenschutzerklärung festhalten. Bei schon registrierten Adressen liefert Supabase
  // einen Platzhalter ohne Identitäten (Schutz vor Ausspähen); dann nichts schreiben.
  if (signUp.user?.identities?.length) await recordPrivacyAck(signUp.user.id);
  // Supabase meldet bei bereits registrierten Adressen bewusst keinen Fehler (Schutz vor Ausspähen).
  return { success: t.auth.registerSuccess };
}

export async function requestPasswordReset(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getDictionary();
  const email = z.email().safeParse(str(formData, "email").toLowerCase());
  if (!email.success) return { error: t.auth.errors.email, fields: { email: str(formData, "email") } };

  const supabase = await createClient();
  const siteUrl = await getSiteUrl();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${siteUrl}/auth/callback?next=/passwort-neu`,
  });
  if (error && (error.code?.includes("rate_limit") || error.message.toLowerCase().includes("rate limit"))) {
    return { error: translateAuthError(t, error) };
  }
  return { success: t.auth.forgotSuccess };
}

export async function updatePassword(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getDictionary();
  const pw = String(formData.get("password") ?? "");
  const pwError = await checkNewPassword(t, pw, String(formData.get("password_confirm") ?? ""));
  if (pwError) return { error: pwError };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return { error: translateAuthError(t, error) };
  redirect("/?hinweis=passwort");
}

/** Eingeladene Person: Passwort festlegen und Stammdaten ergänzen. */
export async function acceptInvitation(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const t = await getDictionary();
  const fields = {
    first_name: str(formData, "first_name"),
    last_name: str(formData, "last_name"),
    nickname: str(formData, "nickname"),
    phone: str(formData, "phone"),
  };
  const profile = profileSchema.safeParse(fields);
  if (!profile.success) return { error: profileError(t, profile.error), fields };
  if (formData.get("consent") !== "on") return { error: t.auth.errors.consent, fields };
  const pw = String(formData.get("password") ?? "");
  const pwError = await checkNewPassword(t, pw, String(formData.get("password_confirm") ?? ""));
  if (pwError) return { error: pwError, fields };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?hinweis=link-ungueltig");

  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return { error: translateAuthError(t, error), fields };

  const { error: profileErr } = await supabase
    .from("profiles")
    .update({
      first_name: profile.data.first_name || null,
      last_name: profile.data.last_name || null,
      nickname: profile.data.nickname,
      phone: profile.data.phone || null,
    })
    .eq("id", user.id);
  if (profileErr) return { error: t.common.error, fields };

  await recordPrivacyAck(user.id);
  await createAdminClient()
    .from("invitations")
    .update({ accepted_at: new Date().toISOString() })
    .eq("user_id", user.id)
    .is("accepted_at", null);

  redirect("/");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
