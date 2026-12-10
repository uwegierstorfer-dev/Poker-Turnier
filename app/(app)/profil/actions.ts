"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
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

/** Eigenes Konto löschen (Art. 17 DSGVO). Spieler und Ergebnisse bleiben ohne Kontoverbindung in der Historie. */
export async function deleteOwnAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user, profile } = await requireMember();
  const t = await getDictionary();
  if (String(formData.get("confirm") ?? "").trim().toUpperCase() !== t.account.deleteWord) return { error: t.account.deleteWrongWord };
  const admin = createAdminClient();
  if (profile.role === "superadmin") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "superadmin")
      .eq("status", "active")
      .neq("id", user.id);
    if (!count) return { error: t.account.deleteLastSuper };
  }
  // Protokoll ohne Kontaktdaten; actor_id wird beim Löschen automatisch geleert.
  await logAudit(user.id, "account.delete_self", "profile", user.id, { player_id: profile.player_id });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: t.common.error };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?hinweis=geloescht");
}
