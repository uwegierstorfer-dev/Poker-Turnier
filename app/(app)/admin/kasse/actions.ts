"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";
import { canEditDay, cashLock } from "@/lib/roles";
import { FINAL_SIZE } from "@/lib/tournament";

export type CashState = { error?: string; success?: string };

/** Ganze Zahl aus einem Textfeld; leer zählt nicht als 0. */
const whole = (max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,6}$/)
    .transform(Number)
    .pipe(z.number().int().min(0).max(max));

const settingsInput = z.object({
  cycle_id: z.uuid(),
  buy_in: whole(1000),
  final_fee: whole(1000),
  rebuy_fee: whole(1000),
  wildcard_fee: whole(1000),
  default_expenses: whole(100_000),
  payout_1: whole(100),
  payout_2: whole(100),
  payout_3: whole(100),
  payout_4: whole(100),
  final_payout: z.array(whole(100)).length(FINAL_SIZE),
});

/** Werte, die auch abgeschlossene Spieltage neu berechnen. */
const RETROACTIVE = ["buy_in", "final_fee", "rebuy_fee", "wildcard_fee", "payout_1", "payout_2", "payout_3", "payout_4"] as const;

/** Kassenwerte eines Zyklus. Nur für Zyklen mit Auswertung: Es wird geändert, nie neu angelegt. */
export async function updateCashSettings(_prev: CashState, formData: FormData): Promise<CashState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = settingsInput.safeParse({ ...Object.fromEntries(formData), final_payout: formData.getAll("final_payout") });
  if (!parsed.success) return { error: t.gameDays.cashPage.errorNumbers };
  const { cycle_id, ...values } = parsed.data;
  if (values.payout_1 + values.payout_2 + values.payout_3 + values.payout_4 !== 100) return { error: t.gameDays.cashPage.errorSum };
  if (values.final_payout.reduce((s, p) => s + p, 0) !== 100) return { error: t.gameDays.cashPage.errorFinalSum };
  const admin = createAdminClient();
  const [{ data: current }, { data: cycle }] = await Promise.all([
    admin.from("cycle_cash").select("*").eq("cycle_id", cycle_id).maybeSingle(),
    admin.from("cycles").select("status, game_days(kind, status)").eq("id", cycle_id).maybeSingle(),
  ]);
  if (!current || !cycle) return { error: t.gameDays.cashPage.noCash };
  const lock = cashLock(ctx.profile.role, cycle.status, cycle.game_days);
  if (lock === "all") return { error: t.gameDays.cashPage.lockedAll };
  if (lock === "fees" && RETROACTIVE.some((k) => values[k] !== current[k])) return { error: t.gameDays.cashPage.lockedFees };
  const { data, error } = await admin.from("cycle_cash").update(values).eq("cycle_id", cycle_id).select("cycle_id").maybeSingle();
  if (error) return { error: t.common.error };
  if (!data) return { error: t.gameDays.cashPage.noCash };
  await logAudit(ctx.user.id, "cash.settings", "cycle", cycle_id, values);
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}

const dayInput = z.object({
  id: z.uuid(),
  expenses: whole(100_000),
  expenses_note: z.string().trim().max(300),
  waive_reason: z.string().trim().max(300),
});

/** Ausgaben und Finaltopf-Verzicht eines Spieltags; nach dem Abschluss nur noch durch Super-Admins. */
export async function updateGameDayCash(_prev: CashState, formData: FormData): Promise<CashState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = dayInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.path[0] === "expenses" ? t.gameDays.cash.errorExpenses : t.auth.errors.tooLong };
  const d = parsed.data;
  const waived = formData.get("final_pot_waived") === "on";
  if (waived && !d.waive_reason) return { error: t.gameDays.cash.errorReason };

  const admin = createAdminClient();
  const { data: day } = await admin.from("game_days").select("id, kind, status, cycle_id, cycles(status)").eq("id", d.id).maybeSingle();
  if (!day || day.kind !== "regular") return { error: t.common.error };
  if (!canEditDay(ctx.profile.role, day.status, day.cycles?.status)) return { error: t.gameDays.cash.locked };
  const { data: cycle } = await admin.from("cycle_cash").select("cycle_id").eq("cycle_id", day.cycle_id).maybeSingle();
  if (!cycle) return { error: t.gameDays.cashPage.noCash };

  const values = {
    expenses: d.expenses,
    expenses_note: d.expenses_note || null,
    final_pot_waived: waived,
    waive_reason: waived ? d.waive_reason : null,
  };
  const { error } = await admin.from("game_day_cash").upsert({ game_day_id: d.id, ...values });
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "cash.gameday", "game_day", d.id, values);
  revalidatePath("/", "layout");
  return { success: t.common.saved };
}
