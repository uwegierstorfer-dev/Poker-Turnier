"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin, requireDayControl, requireTimerControl } from "@/lib/auth";
import type { Json } from "@/lib/database.types";
import { getDictionary } from "@/lib/i18n";
import { canRunDay } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { addTime, jump, parseLevels, pause, setFast, start, startBreak, TABLE_BREAK_MINUTES } from "@/lib/timer";
import { dbNow, ensureTimer, toState } from "@/lib/timers-server";

const commands = ["start", "pause", "plus", "minus", "next", "prev", "break", "fast_on", "fast_off"] as const;
const commandInput = z.object({ timer_id: z.uuid(), cmd: z.enum(commands) });

export async function timerCommand(formData: FormData) {
  const ctx = await requireTimerControl();
  const { timer_id, cmd } = commandInput.parse(Object.fromEntries(formData));
  const admin = createAdminClient();
  const { data: row } = await admin.from("timers").select("*").eq("id", timer_id).maybeSingle();
  if (!row) return;
  const state = toState(row);
  const now = await dbNow();
  const patch = {
    start: () => start(state, now),
    pause: () => pause(state, now),
    plus: () => addTime(state, now, 60_000),
    minus: () => addTime(state, now, -60_000),
    next: () => jump(state, now, 1),
    prev: () => jump(state, now, -1),
    break: () => startBreak(state, now, TABLE_BREAK_MINUTES),
    fast_on: () => setFast(state, now, true),
    fast_off: () => setFast(state, now, false),
  }[cmd]();
  await admin.from("timers").update(patch).eq("id", timer_id);
  if (cmd !== "plus" && cmd !== "minus") await logAudit(ctx.user.id, `timer.${cmd}`, "timer", timer_id, { kind: row.kind });
  revalidatePath("/timer");
}

/** Timer für einen laufenden Spieltag von Hand anlegen (z. B. LL-Tisch unter 20 Teilnehmern). */
export async function createTimer(formData: FormData) {
  const ctx = await requireDayControl();
  const { id, kind } = z.object({ id: z.uuid(), kind: z.enum(["main", "ll"]) }).parse(Object.fromEntries(formData));
  const admin = createAdminClient();
  const { data: day } = await admin.from("game_days").select("kind, status, cycles(status)").eq("id", id).maybeSingle();
  if (!day || day.status !== "live" || !canRunDay(ctx.profile.role, day.status, day.cycles?.status)) return;
  const timerId = await ensureTimer(id, kind, kind === "ll" ? "ll" : day.kind === "final" ? "final" : "main");
  await logAudit(ctx.user.id, "timer.create", "timer", timerId, { kind });
  revalidatePath("/timer");
}

export type TemplateState = { error?: string; success?: string };

export async function saveTemplate(_prev: TemplateState, formData: FormData): Promise<TemplateState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const kind = z.enum(["main", "ll", "final"]).safeParse(formData.get("kind"));
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("levels") ?? "[]"));
  } catch {
    raw = null;
  }
  const levels = parseLevels(raw);
  if (!kind.success || !Array.isArray(raw) || levels.length !== raw.length || levels.length === 0) return { error: t.timer.templates.invalid };
  const admin = createAdminClient();
  const { error } = await admin
    .from("blind_templates")
    .upsert({ kind: kind.data, levels: levels as unknown as Json, updated_by: ctx.user.id });
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "blinds.update", "blind_template", null, { kind: kind.data, levels: levels.length });
  revalidatePath("/admin/blinds");
  return { success: t.common.saved };
}
