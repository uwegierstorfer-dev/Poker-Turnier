"use server";

import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { sendPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

export type PushFormState = { error?: string; success?: string };

const input = z.object({
  occasion: z.enum(["new_day", "reminder", "final", "custom"]),
  day_id: z.union([z.uuid(), z.literal("")]),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(300),
});

/** Push an Mitglieder senden: Finale-Einladung nur an die Eingeladenen, sonst an alle aktiven Mitglieder. */
export async function sendPushAction(_prev: PushFormState, formData: FormData): Promise<PushFormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = input.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.push.admin.invalid };
  const { occasion, day_id, title, body } = parsed.data;
  if (occasion !== "custom" && !day_id) return { error: t.push.admin.chooseDay };

  let recipients: string[] | "all" = "all";
  if (occasion === "final") {
    const admin = createAdminClient();
    const { data: regs } = await admin.from("registrations").select("player_id, status").eq("game_day_id", day_id).in("status", ["invited", "in"]);
    const players = (regs ?? []).map((r) => r.player_id);
    const { data: profiles } = players.length ? await admin.from("profiles").select("id").in("player_id", players) : { data: [] };
    recipients = (profiles ?? []).map((p) => p.id);
  }

  try {
    const url = day_id ? `/spieltage/${day_id}` : "/";
    const result = await sendPush(recipients, { title, body, url });
    await logAudit(ctx.user.id, "push.send", "push", day_id || null, { occasion, title, ...result });
    return { success: fmt(t.push.admin.sent, { users: result.users, devices: result.sent }) };
  } catch (e) {
    console.error("Push-Versand fehlgeschlagen:", e instanceof Error ? e.message : e);
    return { error: t.push.admin.failed };
  }
}
