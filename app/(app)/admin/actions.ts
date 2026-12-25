"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin, requireSuperadmin } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import type { AccountStatus, UserRole } from "@/lib/database.types";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { SPECIAL_TABS } from "@/lib/special-rounds";
import { STAT_BOXES } from "@/lib/stats-boxes";
import { assignableRoles, canApprove, canChangeRole, canDeleteAccount, canManage, statusAfterUnblock } from "@/lib/roles";
import { getSiteUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

export type FormState = { error?: string; success?: string; values?: Record<string, string> };

const ROLES = ["user", "timer", "director", "admin", "superadmin"] as const;
const BAN_FOREVER = "876000h";

/** Lädt Ziel-Konto und prüft, ob der angemeldete Admin es verwalten darf. */
async function loadTarget(targetId: string) {
  const ctx = await requireAdmin();
  const admin = createAdminClient();
  const { data: target } = await admin.from("profiles").select("*").eq("id", targetId).maybeSingle();
  const allowed = !!target && canManage(ctx.profile.role, target.role, target.id === ctx.user.id);
  return { ...ctx, admin, target, allowed };
}

async function activeSuperadmins(admin: ReturnType<typeof createAdminClient>) {
  const { count } = await admin
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("role", "superadmin")
    .eq("status", "active");
  return count ?? 0;
}

async function setStatus(targetId: string, action: "user.approve" | "user.block" | "user.unblock") {
  const { admin, target, allowed, user } = await loadTarget(targetId);
  if (!target || !allowed) return;
  if (action === "user.approve" && !canApprove(target)) return;
  if (action === "user.unblock" && target.status !== "blocked") return;
  const status: AccountStatus = action === "user.block" ? "blocked" : action === "user.approve" ? "active" : statusAfterUnblock(target);
  if (status !== "active" && target.role === "superadmin" && (await activeSuperadmins(admin)) <= 1) return;

  const update: { status: AccountStatus; approved_at?: string; approved_by?: string } = { status };
  if (status === "active" && !target.approved_at) {
    update.approved_at = new Date().toISOString();
    update.approved_by = user.id;
  }
  const { error } = await admin.from("profiles").update(update).eq("id", targetId);
  if (error) throw new Error(error.message);
  // Sperre auch in Supabase Auth, damit bestehende Sitzungen nicht verlängert werden können.
  await admin.auth.admin.updateUserById(targetId, { ban_duration: status === "blocked" ? BAN_FOREVER : "none" });
  await logAudit(user.id, action, "profile", targetId, { email: target.email, from: target.status, to: status });
  revalidatePath("/admin", "layout");
}

export async function approveUser(formData: FormData) {
  await setStatus(String(formData.get("id")), "user.approve");
}
export async function blockUser(formData: FormData) {
  await setStatus(String(formData.get("id")), "user.block");
}
export async function unblockUser(formData: FormData) {
  await setStatus(String(formData.get("id")), "user.unblock");
}

const userInput = z.object({
  id: z.uuid(),
  first_name: z.string().trim().max(60),
  last_name: z.string().trim().max(60),
  nickname: z.string().trim().max(60),
  phone: z.string().trim().max(30).regex(/^[+0-9 ()/-]*$/),
  role: z.enum(ROLES),
});

export async function updateUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const t = await getDictionary();
  const parsed = userInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.path[0] === "phone" ? t.auth.errors.phone : t.auth.errors.tooLong };
  }
  const d = parsed.data;
  const { admin, target, allowed, user, profile } = await loadTarget(d.id);
  if (!target || !allowed) return { error: t.common.noAccess };
  if (d.role !== target.role) {
    if (!canChangeRole(profile.role, target.role, d.role, target.id === user.id)) return { error: t.common.noAccess };
    if (target.role === "superadmin" && (await activeSuperadmins(admin)) <= 1) return { error: t.admin.lastSuperadmin };
    // Spieler-Konten bleiben Benutzer; Admin-Rechte bekommt ein eigenes, zweites Konto.
    if (d.role !== "user" && target.player_id) return { error: t.admin.linkedNoAdmin };
  }
  const changes = {
    first_name: d.first_name || null,
    last_name: d.last_name || null,
    nickname: d.nickname || null,
    phone: d.phone || null,
    role: d.role,
  };
  const { error } = await admin.from("profiles").update(changes).eq("id", d.id);
  if (error) return { error: t.common.error };
  const changed = Object.fromEntries(
    Object.entries(changes).filter(([k, v]) => (target as Record<string, unknown>)[k] !== v),
  );
  await logAudit(user.id, "user.update", "profile", d.id, { email: target.email, changed });
  revalidatePath("/admin", "layout");
  return { success: t.common.saved };
}

const inviteInput = z.object({
  email: z.email().trim().toLowerCase(),
  nickname: z.string().trim().max(60),
  role: z.enum(ROLES),
});

export async function inviteUser(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = inviteInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.auth.errors.email };
  const { email, nickname, role } = parsed.data;
  if (!assignableRoles(ctx.profile.role).includes(role as UserRole)) return { error: t.common.noAccess };

  const admin = createAdminClient();
  const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) return { error: t.admin.inviteExists };

  const siteUrl = await getSiteUrl();
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/auth/callback?next=/einladung`,
    data: { nickname: nickname || null, locale: await getLocale() },
  });
  if (error || !data.user) {
    console.error("Einladung fehlgeschlagen:", error?.code, error?.message);
    return { error: error?.code === "email_exists" ? t.admin.inviteExists : t.auth.errors.mail };
  }
  // Eingeladene Konten sind sofort freigegeben; die Rolle setzt nur der Server.
  await admin
    .from("profiles")
    .update({ status: "active", role, approved_at: new Date().toISOString(), approved_by: ctx.user.id })
    .eq("id", data.user.id);
  await admin.from("invitations").insert({ email, role, invited_by: ctx.user.id, user_id: data.user.id });
  await logAudit(ctx.user.id, "user.invite", "profile", data.user.id, { email, role });
  revalidatePath("/admin", "layout");
  return { success: fmt(t.admin.inviteSent, { email }) };
}

const settingsInput = z.object({
  club_name: z.string().trim().min(1).max(60),
  venue: z.string().trim().max(120),
  default_locale: z.enum(["de", "en"]),
});

export async function updateSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = settingsInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.auth.errors.tooLong };
  const admin = createAdminClient();
  const { error } = await admin
    .from("app_settings")
    .update({ ...parsed.data, venue: parsed.data.venue || null, updated_by: ctx.user.id, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "settings.update", "app_settings", "1", parsed.data);
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}

/** Auswertungen: welche Boxen Benutzer sehen (Admins sehen immer alle). */
export async function updateStatsBoxes(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const hidden = STAT_BOXES.filter((b) => formData.get(`show_${b}`) !== "on");
  const admin = createAdminClient();
  const { error } = await admin
    .from("app_settings")
    .update({ stats_hidden: hidden, updated_by: ctx.user.id, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "settings.stats_boxes", "app_settings", "1", { hidden });
  revalidatePath("/auswertungen");
  revalidatePath("/admin/einstellungen");
  return { success: t.common.saved };
}

/** Ranglisten: welche Sonderrunden-Reiter (Finals, kleines Finale, Damen) Benutzer sehen. */
export async function updateRankingTabs(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const hidden = SPECIAL_TABS.map((s) => s.tab).filter((tab) => formData.get(`show_${tab}`) !== "on");
  const admin = createAdminClient();
  const { error } = await admin
    .from("app_settings")
    .update({ rankings_hidden: hidden, updated_by: ctx.user.id, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "settings.ranking_tabs", "app_settings", "1", { hidden });
  revalidatePath("/ranglisten");
  revalidatePath("/archiv", "layout");
  revalidatePath("/admin/einstellungen");
  return { success: t.common.saved };
}

const operatorInput = z.object({
  operator_name: z.string().trim().max(120),
  operator_street: z.string().trim().max(120),
  operator_city: z.string().trim().max(120),
  operator_email: z.union([z.literal(""), z.email().trim().max(200)]),
  operator_phone: z.string().trim().max(40),
});

/** Betreiberangaben für Impressum und Datenschutz: nur Super-Admins. */
export async function updateOperator(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireSuperadmin();
  const t = await getDictionary();
  const raw = Object.fromEntries(formData);
  const parsed = operatorInput.safeParse(raw);
  // Eingaben zurückgeben, damit das Formular nach einem Fehler nicht leer ist.
  if (!parsed.success) return { error: t.legal.operatorInvalid, values: Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v)])) };
  const data = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, v || null]));
  const { error } = await createAdminClient()
    .from("app_settings")
    .update({ ...data, updated_by: ctx.user.id, updated_at: new Date().toISOString() })
    .eq("id", 1);
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "settings.operator", "app_settings", "1", {});
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}

const mailInput = z.object({
  smtp_host: z.string().trim().max(200),
  smtp_port: z.union([z.literal(""), z.coerce.number().int().min(1).max(65535)]),
  smtp_user: z.string().trim().max(200),
  smtp_password: z.string().max(200),
  from_name: z.string().trim().max(100),
  from_email: z.union([z.literal(""), z.email().trim()]),
});

export async function updateMailSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = mailInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.common.error };
  const d = parsed.data;
  const update = {
    smtp_host: d.smtp_host || null,
    smtp_port: d.smtp_port === "" ? null : d.smtp_port,
    smtp_secure: formData.get("smtp_secure") === "on",
    smtp_user: d.smtp_user || null,
    from_name: d.from_name || null,
    from_email: d.from_email || null,
    updated_by: ctx.user.id,
    updated_at: new Date().toISOString(),
    // Passwort nur ersetzen, wenn ein neues eingegeben wurde; gespeichert wird es verschlüsselt.
    ...(d.smtp_password ? { smtp_password_enc: encryptSecret(d.smtp_password) } : {}),
  };
  const { error } = await createAdminClient().from("mail_settings").update(update).eq("id", 1);
  if (error) return { error: t.common.error };
  const { smtp_password_enc: _omit, ...logged } = update as typeof update & { smtp_password_enc?: string };
  await logAudit(ctx.user.id, "mail.update", "mail_settings", "1", { ...logged, password_changed: Boolean(d.smtp_password) });
  revalidatePath("/admin/einstellungen");
  return { success: t.common.saved };
}

/**
 * Zwei-Faktor eines anderen Kontos zurücksetzen (Handy verloren). Nur Super-Admins, nie das eigene Konto;
 * die Person richtet danach neu ein (Admins müssen das, bevor ihre Rechte wieder gelten).
 */
export async function resetUserMfa(formData: FormData) {
  const ctx = await requireSuperadmin();
  const targetId = z.uuid().parse(String(formData.get("id") ?? ""));
  if (targetId === ctx.user.id) return;
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: targetId });
  if (error) throw new Error(error.message);
  for (const f of data.factors) {
    const { error: delError } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: targetId });
    if (delError) throw new Error(delError.message);
  }
  await logAudit(ctx.user.id, "user.mfa_reset", "profile", targetId, { factors: data.factors.length });
  revalidatePath(`/admin/nutzer/${targetId}`);
}

/**
 * Servicekonto (Spielleiter, Timer) endgültig löschen, nur Super-Admins. Benutzer und Admins stellen einen Löschantrag.
 * Spieltage und Ergebnisse bleiben, die E-Mail-Adresse verschwindet aus dem Protokoll.
 */
export async function deleteServiceAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireSuperadmin();
  const t = await getDictionary();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { error: t.common.error };
  const db = createAdminClient();
  const { data: target } = await db.from("profiles").select("id, role, email").eq("id", id.data).maybeSingle();
  if (!target || !canDeleteAccount(ctx.profile.role, target.role, target.id === ctx.user.id)) return { error: t.common.noAccess };
  const { error } = await db.auth.admin.deleteUser(target.id);
  if (error) return { error: t.common.error };
  // Kein Spieler am Konto (DB-Check), daher nur das Protokoll bereinigen.
  const { error: scrubError } = await db.rpc("scrub_deleted_account", { p_user: target.id, p_player: null, p_email: target.email });
  if (scrubError) console.error("Bereinigung nach Löschen eines Servicekontos fehlgeschlagen:", scrubError.message);
  await logAudit(ctx.user.id, "user.delete_service", "profile", target.id, { role: target.role });
  revalidatePath("/", "layout");
  redirect(`/admin/nutzer?hinweis=${scrubError ? "bereinigung" : "geloescht"}`);
}
