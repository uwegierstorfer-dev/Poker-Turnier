"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canRequestData, REASON_MAX } from "@/lib/account-requests";
import { otherSuperadmins } from "@/lib/account-requests-server";
import { logAudit } from "@/lib/audit";
import { requireMember } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDictionary } from "@/lib/i18n";

export type FormState = { error?: string; success?: string };

const profileInput = z.object({
  first_name: z.string().trim().max(60),
  last_name: z.string().trim().max(60),
  nickname: z.string().trim().min(1).max(60),
  phone: z.string().trim().max(30).regex(/^[+0-9 ()/-]*$/),
});

export async function updateOwnProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await requireMember();
  const t = await getDictionary();
  const parsed = profileInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const path = parsed.error.issues[0]?.path[0];
    return { error: path === "nickname" ? t.auth.errors.nickname : path === "phone" ? t.auth.errors.phone : t.auth.errors.tooLong };
  }
  const d = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ first_name: d.first_name || null, last_name: d.last_name || null, nickname: d.nickname, phone: d.phone || null })
    .eq("id", user.id);
  if (error) return { error: t.common.error };
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}

/** Eigenes Spielerprofil mit Statistiken für alle freigeben oder verbergen (nur der verknüpfte Spieler). */
export async function setStatsVisibility(formData: FormData) {
  const { profile } = await requireMember();
  if (!profile.player_id) return;
  const visible = formData.get("visible") === "1";
  const admin = createAdminClient();
  await admin.from("players").update({ stats_public: visible }).eq("id", profile.player_id);
  await logAudit(profile.id, visible ? "player.stats_public" : "player.stats_hidden", "player", profile.player_id, {});
  revalidatePath("/", "layout");
}

/** Antrag auf Datenauskunft (Art. 15) oder Kontolöschung (Art. 17 DSGVO). Der Grund ist freiwillig, entschieden wird unter Admin > Datenanträge. */
export async function requestAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user, profile } = await requireMember();
  const t = await getDictionary();
  if (!canRequestData(profile.role)) return { error: t.account.serviceAccount };
  const kind = z.enum(["export", "delete"]).safeParse(formData.get("kind"));
  if (!kind.success) return { error: t.common.error };
  const reason = String(formData.get("reason") ?? "").trim();
  if (reason.length > REASON_MAX) return { error: t.account.reasonTooLong };
  const admin = createAdminClient();
  if (kind.data === "delete") {
    if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== t.account.deleteWord) return { error: t.account.deleteWrongWord };
    if (profile.role === "superadmin" && !(await otherSuperadmins(user.id))) return { error: t.account.deleteLastSuper };
  }
  const { error } = await admin.from("account_requests").insert({ user_id: user.id, kind: kind.data, reason: reason || null });
  if (error) return { error: error.code === "23505" ? t.account.alreadyOpen : t.common.error };
  await logAudit(user.id, `account.request_${kind.data}`, "profile", user.id);
  revalidatePath("/", "layout");
  return { success: t.account.requested };
}

export async function withdrawAccountRequest(formData: FormData) {
  const { user } = await requireMember();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return;
  const { data } = await createAdminClient()
    .from("account_requests")
    .update({ status: "withdrawn" })
    .eq("id", id.data)
    .eq("user_id", user.id)
    .eq("status", "open")
    .select("kind")
    .maybeSingle();
  if (data) await logAudit(user.id, `account.withdraw_${data.kind}`, "profile", user.id);
  revalidatePath("/", "layout");
}
