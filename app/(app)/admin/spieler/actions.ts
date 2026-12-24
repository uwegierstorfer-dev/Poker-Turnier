"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";

export type FormState = { error?: string; success?: string };

const UNIQUE_VIOLATION = "23505";

const createInput = z.object({
  nickname: z.string().trim().min(1).max(60),
  first_name: z.string().trim().max(60).optional().default(""),
  last_name: z.string().trim().max(60).optional().default(""),
});

export async function createPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = createInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "nickname" ? t.players.nameRequired : t.auth.errors.tooLong };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("players")
    .insert({ nickname: parsed.data.nickname, first_name: parsed.data.first_name || null, last_name: parsed.data.last_name || null })
    .select("id")
    .single();
  if (error) return { error: error.code === UNIQUE_VIOLATION ? t.players.nameTaken : t.common.error };
  await logAudit(ctx.user.id, "player.create", "player", data.id, { nickname: parsed.data.nickname });
  revalidatePath("/", "layout");
  return { success: fmt(t.players.created, { name: parsed.data.nickname }) };
}

const updateInput = z.object({
  id: z.uuid(),
  nickname: z.string().trim().min(1).max(60),
  first_name: z.string().trim().max(60),
  last_name: z.string().trim().max(60),
  notes: z.string().trim().max(500),
  profile_id: z.union([z.literal(""), z.uuid()]),
});

export async function updatePlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = updateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "nickname" ? t.players.nameRequired : t.auth.errors.tooLong };
  const d = parsed.data;
  const admin = createAdminClient();
  const { data: before } = await admin.from("players").select("*").eq("id", d.id).maybeSingle();
  if (!before) return { error: t.common.error };

  // Konto-Verknüpfung prüfen (ein Konto gehört höchstens zu einem Spieler)
  const { data: linked } = await admin.from("profiles").select("id, email").eq("player_id", d.id).maybeSingle();
  const relink = (linked?.id ?? "") !== d.profile_id;
  const { data: target } =
    relink && d.profile_id
      ? await admin.from("profiles").select("id, email, player_id, role, first_name, last_name").eq("id", d.profile_id).maybeSingle()
      : { data: null };
  if (relink && d.profile_id) {
    if (!target) return { error: t.common.error };
    if (target.role !== "user") return { error: t.players.accountNotUser };
    if (target.player_id && target.player_id !== d.id) return { error: t.players.accountTaken };
  }

  // Beim neuen Verknüpfen übernimmt der Spieler Vor- und Nachname aus dem Konto (sofern dort eingetragen).
  const changes = {
    nickname: d.nickname,
    first_name: target?.first_name?.trim() || d.first_name || null,
    last_name: target?.last_name?.trim() || d.last_name || null,
    notes: d.notes || null,
    is_active: formData.get("is_active") === "on",
  };
  const { error } = await admin.from("players").update(changes).eq("id", d.id);
  if (error) return { error: error.code === UNIQUE_VIOLATION ? t.players.nameTaken : t.common.error };

  let account: { from: string | null; to: string | null } | undefined;
  if (relink) {
    if (target) {
      if (linked) await admin.from("profiles").update({ player_id: null }).eq("id", linked.id);
      const { error: linkError } = await admin.from("profiles").update({ player_id: d.id }).eq("id", target.id);
      if (linkError) return { error: t.common.error };
      account = { from: linked?.email ?? null, to: target.email };
    } else if (linked) {
      await admin.from("profiles").update({ player_id: null }).eq("id", linked.id);
      account = { from: linked.email, to: null };
    }
  }

  const changed = Object.fromEntries(Object.entries(changes).filter(([k, v]) => (before as Record<string, unknown>)[k] !== v));
  await logAudit(ctx.user.id, "player.update", "player", d.id, { nickname: d.nickname, changed, ...(account ? { account } : {}) });
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}

const mergeInput = z.object({ source: z.uuid(), target: z.uuid() });

export async function mergePlayers(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = mergeInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success || parsed.data.source === parsed.data.target) return { error: t.players.mergeChoose };
  const admin = createAdminClient();
  // Zusammenführen schreibt Ergebnisse abgeschlossener Spieltage um: mit Ergebnissen nur Super-Admins.
  if (ctx.profile.role !== "superadmin") {
    const { count, error: countError } = await admin.from("results").select("id", { count: "exact", head: true }).eq("player_id", parsed.data.source);
    if (countError) return { error: t.common.error };
    if (count) return { error: t.players.mergeSuperadmin };
  }
  const { data: players } = await admin.from("players").select("id, nickname").in("id", [parsed.data.source, parsed.data.target]);
  const name = (id: string) => players?.find((p) => p.id === id)?.nickname ?? id;

  const { error } = await admin.rpc("merge_players", { p_source: parsed.data.source, p_target: parsed.data.target });
  if (error) {
    if (error.message.startsWith("conflict:")) {
      const days = error.message.slice(9).split(", ");
      return { error: fmt(t.players.mergeConflict, { days: days.slice(0, 6).join(", ") + (days.length > 6 ? ", …" : "") }) };
    }
    if (error.message === "account_conflict") return { error: t.players.accountTaken };
    return { error: t.common.error };
  }
  await logAudit(ctx.user.id, "player.merge", "player", parsed.data.target, {
    from: name(parsed.data.source),
    into: name(parsed.data.target),
  });
  revalidatePath("/", "layout");
  redirect(`/admin/spieler/${parsed.data.target}?hinweis=zusammengefuehrt`);
}
