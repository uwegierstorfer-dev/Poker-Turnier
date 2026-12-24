"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logAudit } from "@/lib/audit";
import { requireAdmin, requireDayControl, requireMember, requireSuperadmin, type Profile } from "@/lib/auth";
import { cycleRange } from "@/lib/cycle-range";
import { dayTitle } from "@/lib/game-days";
import { fmt, getDictionary } from "@/lib/i18n";
import { pointsFor } from "@/lib/points";
import { canChangeDate, canEditDay, canRunDay } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { finalSelection } from "@/lib/final";
import { ensureTimer, timerAutomation } from "@/lib/timers-server";
import { activeEntries, computePlaces, drawSeats, FINAL_SIZE, lateSeat, MAX_REBUYS } from "@/lib/tournament";

export type FormState = { error?: string; success?: string };

const REGULAR_DAYS = 12;
const FINAL_NUMBER = 13;
const id = z.uuid();

function refresh(dayId?: string) {
  revalidatePath("/", "layout");
  revalidatePath("/timer");
  if (dayId) revalidatePath(`/spieltage/${dayId}`);
}

async function loadDay(dayId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("game_days").select("*, cycles(id, number, label, status)").eq("id", dayId).maybeSingle();
  return data;
}

type Day = NonNullable<Awaited<ReturnType<typeof loadDay>>>;

/** Abgeschlossene Spieltage und Spieltage abgeschlossener Zyklen ändern nur Super-Admins. */
const mayEdit = (ctx: { profile: Profile }, day: Day) => canEditDay(ctx.profile.role, day.status, day.cycles?.status);

/** Durchführen (Anmeldungen, Start, Live-Erfassung, Abschluss) dürfen zusätzlich Spielleiter. */
const mayRun = (ctx: { profile: Profile }, day: Day) => canRunDay(ctx.profile.role, day.status, day.cycles?.status);

function str(formData: FormData, key: string) {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

/* -------------------------------------------------------------------------- */
/* Spieltag anlegen, ändern, löschen                                            */
/* -------------------------------------------------------------------------- */

const createInput = z.object({
  played_on: z.iso.date(),
  starts_at: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]),
  new_cycle: z.string().trim().max(40),
});

export async function createGameDay(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = createInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.gameDays.errors.date };
  const { played_on, starts_at, new_cycle } = parsed.data;
  const admin = createAdminClient();

  let cycleId: string;
  if (new_cycle) {
    const { data: last } = await admin.from("cycles").select("number").order("number", { ascending: false }).limit(1).maybeSingle();
    await admin.from("cycles").update({ status: "closed" }).eq("status", "running");
    const { data: cycle, error } = await admin
      .from("cycles")
      .insert({ number: (last?.number ?? 0) + 1, label: new_cycle, status: "running", starts_on: played_on })
      .select("id, number, label")
      .single();
    if (error) return { error: t.common.error };
    cycleId = cycle.id;
    // Kassenwerte des vorherigen Zyklus übernehmen (ohne Vorgänger gelten die Standardwerte der Tabelle).
    const { data: prev } = await admin.from("cycle_cash").select("*, cycles!inner(number)").order("cycles(number)", { ascending: false }).limit(1).maybeSingle();
    const { error: cashError } = await admin.from("cycle_cash").insert({
      cycle_id: cycle.id,
      ...(prev && {
        buy_in: prev.buy_in,
        final_fee: prev.final_fee,
        rebuy_fee: prev.rebuy_fee,
        wildcard_fee: prev.wildcard_fee,
        default_expenses: prev.default_expenses,
        payout_1: prev.payout_1,
        payout_2: prev.payout_2,
        payout_3: prev.payout_3,
        payout_4: prev.payout_4,
        final_payout: prev.final_payout,
      }),
    });
    if (cashError) console.error("cycle_cash", cashError.message);
    await logAudit(ctx.user.id, "cycle.create", "cycle", cycle.id, { label: cycle.label, number: cycle.number });
  } else {
    const { data: running } = await admin.from("cycles").select("id").eq("status", "running").maybeSingle();
    if (!running) return { error: t.gameDays.errors.noCycle };
    cycleId = running.id;
  }

  const { data: days } = await admin.from("game_days").select("number").eq("cycle_id", cycleId).eq("kind", "regular");
  const number = Math.max(0, ...(days ?? []).map((d) => d.number)) + 1;
  if (number > REGULAR_DAYS) return { error: t.gameDays.errors.cycleFull };

  const { data: day, error } = await admin
    .from("game_days")
    .insert({ cycle_id: cycleId, number, kind: "regular", status: "planned", played_on, starts_at: starts_at || "20:00" })
    .select("id")
    .single();
  if (error) return { error: t.common.error };
  const { data: cash } = await admin.from("cycle_cash").select("default_expenses").eq("cycle_id", cycleId).maybeSingle();
  if (cash?.default_expenses) await admin.from("game_day_cash").insert({ game_day_id: day.id, expenses: cash.default_expenses });
  await logAudit(ctx.user.id, "gameday.create", "game_day", day.id, { number, played_on });
  refresh();
  redirect(`/spieltage/${day.id}`);
}

const updateInput = z.object({ id, played_on: z.iso.date(), starts_at: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/) });

export async function updateGameDay(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireAdmin();
  const t = await getDictionary();
  const parsed = updateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.gameDays.errors.date };
  const day = await loadDay(parsed.data.id);
  // Abgeschlossene Spieltage nur über updateClosedDate (Super-Admins).
  if (!day || day.status === "closed" || !mayEdit(ctx, day)) return { error: t.common.noAccess };
  if (!canChangeDate(ctx.profile.role, day.played_on, parsed.data.played_on)) return { error: t.gameDays.errors.dateSuperadmin };
  const admin = createAdminClient();
  const { error } = await admin
    .from("game_days")
    .update({ played_on: parsed.data.played_on, starts_at: parsed.data.starts_at })
    .eq("id", parsed.data.id)
    .neq("status", "closed");
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "gameday.update", "game_day", parsed.data.id, { played_on: parsed.data.played_on, starts_at: parsed.data.starts_at });
  refresh(parsed.data.id);
  return { success: t.common.saved };
}

const closedDateInput = z.object({ id, played_on: z.iso.date() });

/** Datum eines abgeschlossenen Spieltags ändern: nur Super-Admins, immer mit altem und neuem Datum im Protokoll. */
export async function updateClosedDate(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireSuperadmin();
  const t = await getDictionary();
  const parsed = closedDateInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.gameDays.errors.date };
  const { played_on } = parsed.data;
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
  if (played_on > today) return { error: t.gameDays.errors.futureDate };
  const day = await loadDay(parsed.data.id);
  if (!day || day.status !== "closed") return { error: t.common.error };
  if (day.played_on === played_on) return { success: t.common.saved };

  const admin = createAdminClient();
  const [{ data: cycle }, { data: regular }] = await Promise.all([
    admin.from("cycles").select("starts_on, ends_on").eq("id", day.cycle_id).single(),
    admin.from("game_days").select("id, played_on").eq("cycle_id", day.cycle_id).eq("kind", "regular").eq("status", "closed"),
  ]);
  const { error } = await admin.from("game_days").update({ played_on }).eq("id", day.id).eq("status", "closed");
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "gameday.date", "game_day", day.id, {
    day: `${day.cycles?.label ?? ""} · ${dayTitle(t, day)}`,
    from: day.played_on,
    to: played_on,
  });

  // Zeitraum des Zyklus (Archiv) mitziehen.
  if (cycle) {
    const range =
      day.kind === "regular"
        ? cycleRange(cycle, (regular ?? []).map((d) => d.played_on), (regular ?? []).map((d) => (d.id === day.id ? played_on : d.played_on)))
        : { ...cycle, ends_on: day.kind === "final" && day.played_on && cycle.ends_on === day.played_on ? played_on : cycle.ends_on };
    if (range.starts_on !== cycle.starts_on || range.ends_on !== cycle.ends_on) await admin.from("cycles").update(range).eq("id", day.cycle_id);
  }
  refresh(day.id);
  return { success: t.common.saved };
}

export async function deleteGameDay(formData: FormData) {
  const ctx = await requireAdmin();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status === "closed" || !mayEdit(ctx, day)) return;
  const admin = createAdminClient();
  await admin.from("game_days").delete().eq("id", dayId);
  await logAudit(ctx.user.id, "gameday.delete", "game_day", dayId, { number: day.number, kind: day.kind, cycle: day.cycles?.label ?? null });
  refresh();
  redirect("/spieltage");
}

/* -------------------------------------------------------------------------- */
/* Anmeldung                                                                    */
/* -------------------------------------------------------------------------- */

const regInput = z.object({ id, status: z.enum(["in", "out"]) });

/** Mitglied meldet sich selbst an oder ab (Spieltag) bzw. sagt zu oder ab (Finale, nur mit Einladung). */
export async function setMyRegistration(formData: FormData) {
  const ctx = await requireMember();
  const { id: dayId, status } = regInput.parse(Object.fromEntries(formData));
  const playerId = ctx.profile.player_id;
  if (!playerId) return;
  const day = await loadDay(dayId);
  if (!day || day.status !== "planned") return;
  const admin = createAdminClient();
  if (day.kind === "final") {
    await admin.from("registrations").update({ status }).eq("game_day_id", dayId).eq("player_id", playerId);
  } else {
    await admin.from("registrations").upsert({ game_day_id: dayId, player_id: playerId, status }, { onConflict: "game_day_id,player_id" });
  }
  refresh(dayId);
}

const regForInput = z.object({ id, player_id: id, status: z.enum(["invited", "in", "out"]) });

/** Admin oder Spielleiter setzt die Anmeldung für einen Spieler (z. B. telefonische Zusage). */
export async function setRegistrationFor(formData: FormData) {
  const ctx = await requireDayControl();
  const { id: dayId, player_id, status } = regForInput.parse(Object.fromEntries(formData));
  const day = await loadDay(dayId);
  if (!day || !mayRun(ctx, day)) return;
  const admin = createAdminClient();
  await admin.from("registrations").upsert({ game_day_id: dayId, player_id, status }, { onConflict: "game_day_id,player_id" });
  await logAudit(ctx.user.id, "registration.set", "game_day", dayId, { player_id, status });
  refresh(dayId);
}

/* -------------------------------------------------------------------------- */
/* TopTen-Finale                                                                */
/* -------------------------------------------------------------------------- */

export async function createFinal(formData: FormData) {
  const ctx = await requireAdmin();
  const cycleId = id.parse(str(formData, "cycle_id"));
  const admin = createAdminClient();
  const { data: cycle } = await admin.from("cycles").select("status").eq("id", cycleId).maybeSingle();
  if (!cycle || !canEditDay(ctx.profile.role, "planned", cycle.status)) return;
  const { data: existing } = await admin.from("game_days").select("id").eq("cycle_id", cycleId).eq("kind", "final").maybeSingle();
  if (existing) redirect(`/spieltage/${existing.id}`);
  const sel = await finalSelection(cycleId, new Set(), FINAL_SIZE);
  const picks = pickedFromTie(formData, sel.tied, sel.slots);
  if (!picks) return;
  const chosen = new Set([...sel.fixed, ...picks].map((p) => p.player_id));
  const top = sel.ordered.filter((o) => chosen.has(o.player_id));
  const { data: day, error } = await admin
    .from("game_days")
    .insert({ cycle_id: cycleId, number: FINAL_NUMBER, kind: "final", status: "planned", starts_at: "20:00", buy_in: 0, final_fee: 0, rebuy_fee: 0, wildcard_fee: 0 })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  if (top.length) {
    await admin
      .from("registrations")
      .insert(top.map((s, i) => ({ game_day_id: day.id, player_id: s.player_id, status: "invited" as const, rank: i + 1 })));
  }
  await logAudit(ctx.user.id, "final.create", "game_day", day.id, {
    invited: top.map((s) => s.nickname),
    ...(sel.tied.length ? { lot: sel.tied.map((s) => s.nickname), drawn: picks.map((p) => p.nickname) } : {}),
  });
  refresh();
  redirect(`/spieltage/${day.id}`);
}

/** Per Los gewählte Spieler aus dem Formular; null, wenn die Auswahl nicht genau passt. */
function pickedFromTie<T extends { player_id: string }>(formData: FormData, tied: T[], slots: number): T[] | null {
  if (!slots) return [];
  const ids = new Set(formData.getAll("pick").map(String));
  const picks = tied.filter((t) => ids.has(t.player_id));
  return picks.length === slots && ids.size === slots ? picks : null;
}

/** Nächsten Spieler der Zyklus-Rangliste als Nachrücker einladen. */
export async function inviteNext(formData: FormData) {
  const ctx = await requireAdmin();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.kind !== "final" || day.status === "closed" || !mayEdit(ctx, day)) return;
  const admin = createAdminClient();
  const { data: regs } = await admin.from("registrations").select("player_id").eq("game_day_id", dayId);
  const taken = new Set((regs ?? []).map((r) => r.player_id));
  const sel = await finalSelection(day.cycle_id, taken, 1);
  const picks = pickedFromTie(formData, sel.tied, sel.slots);
  const next = sel.fixed[0] ?? picks?.[0];
  if (!next) return;
  const index = sel.ordered.indexOf(next);
  await admin.from("registrations").insert({ game_day_id: dayId, player_id: next.player_id, status: "invited", rank: index + 1 });
  await logAudit(ctx.user.id, "final.invite", "game_day", dayId, {
    player: next.nickname,
    rank: index + 1,
    ...(sel.tied.length ? { lot: sel.tied.map((s) => s.nickname) } : {}),
  });
  refresh(dayId);
}

/* -------------------------------------------------------------------------- */
/* Live-Erfassung (Admin oder Spielleiter am Tablet)                            */
/* -------------------------------------------------------------------------- */

async function entriesOf(dayId: string) {
  const admin = createAdminClient();
  const { data } = await admin.from("entries").select("*").eq("game_day_id", dayId);
  return data ?? [];
}

/** Spieltag starten: Zugesagte werden als Teilnehmer übernommen (Check-in). */
export async function startLive(formData: FormData) {
  const ctx = await requireDayControl();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status !== "planned" || !mayRun(ctx, day)) return;
  const admin = createAdminClient();
  const { data: regs } = await admin.from("registrations").select("player_id").eq("game_day_id", dayId).eq("status", "in");
  if (regs?.length) {
    await admin
      .from("entries")
      .upsert(regs.map((r) => ({ game_day_id: dayId, player_id: r.player_id })), { onConflict: "game_day_id,player_id", ignoreDuplicates: true });
  }
  await admin.from("game_days").update({ status: "live" }).eq("id", dayId);
  await ensureTimer(dayId, "main", day.kind === "final" ? "final" : "main");
  await logAudit(ctx.user.id, "gameday.start", "game_day", dayId, { entries: regs?.length ?? 0 });
  refresh(dayId);
  redirect(`/spieltage/${dayId}/leitung`);
}

const addInput = z.object({ id, player_id: z.union([z.literal(""), id]), nickname: z.string().trim().max(60) });

/** Teilnehmer dazunehmen (spontan, Gast oder Late-Buy-In). Neue Namen werden als Spieler angelegt. */
export async function addEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireDayControl();
  const t = await getDictionary();
  const parsed = addInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success || (!parsed.data.player_id && !parsed.data.nickname)) return { error: t.gameDays.errors.choosePlayer };
  const { id: dayId, nickname } = parsed.data;
  const day = await loadDay(dayId);
  if (!day || day.status !== "live") return { error: t.common.error };
  if (!mayRun(ctx, day)) return { error: t.common.noAccess };
  const admin = createAdminClient();

  let playerId = parsed.data.player_id;
  if (!playerId) {
    const { data: found } = await admin.from("players").select("id").ilike("nickname", nickname.replace(/[\\%_]/g, (m) => `\\${m}`)).maybeSingle();
    if (found) playerId = found.id;
    else {
      const { data: created, error } = await admin.from("players").insert({ nickname }).select("id").single();
      if (error) return { error: t.common.error };
      playerId = created.id;
      await logAudit(ctx.user.id, "player.create", "player", playerId, { nickname, via: "check-in" });
    }
  }

  const entries = await entriesOf(dayId);
  if (entries.some((e) => e.player_id === playerId)) return { error: t.gameDays.errors.alreadyIn };
  const drawn = entries.some((e) => e.table_no != null);
  const seat = drawn ? lateSeat(activeEntries(entries)) : { table_no: null, seat_no: null };
  const { error } = await admin.from("entries").insert({ game_day_id: dayId, player_id: playerId, ...seat });
  if (error) return { error: t.common.error };
  await logAudit(ctx.user.id, "entry.add", "game_day", dayId, { player_id: playerId, ...seat });
  refresh(dayId);
  return { success: drawn ? fmt(t.gameDays.live.seated, { table: seat.table_no ?? 1, seat: seat.seat_no ?? 1 }) : t.gameDays.live.added };
}

async function entryFor(formData: FormData) {
  const ctx = await requireDayControl();
  const entryId = id.parse(str(formData, "entry_id"));
  const admin = createAdminClient();
  const { data: entry } = await admin.from("entries").select("*, game_days(status, cycles(status))").eq("id", entryId).maybeSingle();
  if (!entry || entry.game_days?.status !== "live") return null;
  if (!canRunDay(ctx.profile.role, entry.game_days.status, entry.game_days.cycles?.status)) return null;
  return { ctx, admin, entry };
}

export async function removeEntry(formData: FormData) {
  const found = await entryFor(formData);
  if (!found || found.entry.out_seq != null) return;
  await found.admin.from("entries").delete().eq("id", found.entry.id);
  await logAudit(found.ctx.user.id, "entry.remove", "game_day", found.entry.game_day_id, { player_id: found.entry.player_id });
  refresh(found.entry.game_day_id);
}

export async function togglePaid(formData: FormData) {
  const found = await entryFor(formData);
  if (!found) return;
  await found.admin.from("entries").update({ paid: !found.entry.paid }).eq("id", found.entry.id);
  refresh(found.entry.game_day_id);
}

export async function changeRebuys(formData: FormData) {
  const found = await entryFor(formData);
  if (!found) return;
  const delta = str(formData, "delta") === "-1" ? -1 : 1;
  const rebuys = Math.min(MAX_REBUYS, Math.max(0, found.entry.rebuys + delta));
  if (rebuys === found.entry.rebuys) return;
  await found.admin.from("entries").update({ rebuys }).eq("id", found.entry.id);
  await logAudit(found.ctx.user.id, "entry.rebuy", "game_day", found.entry.game_day_id, { player_id: found.entry.player_id, rebuys });
  refresh(found.entry.game_day_id);
}

/** Spieler scheidet aus: bekommt die nächste Nummer der Ausscheide-Reihenfolge. */
export async function bust(formData: FormData) {
  const found = await entryFor(formData);
  if (!found || found.entry.out_seq != null) return;
  const entries = await entriesOf(found.entry.game_day_id);
  if (activeEntries(entries).length <= 1) return;
  const next = Math.max(0, ...entries.map((e) => e.out_seq ?? 0)) + 1;
  await found.admin.from("entries").update({ out_seq: next }).eq("id", found.entry.id);
  await logAudit(found.ctx.user.id, "entry.bust", "game_day", found.entry.game_day_id, { player_id: found.entry.player_id, out_seq: next });
  await timerAutomation(found.entry.game_day_id);
  refresh(found.entry.game_day_id);
}

/** Letztes Ausscheiden rückgängig machen. */
export async function undoBust(formData: FormData) {
  const ctx = await requireDayControl();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status !== "live" || !mayRun(ctx, day)) return;
  const entries = await entriesOf(dayId);
  const last = entries.filter((e) => e.out_seq != null).sort((a, b) => (b.out_seq ?? 0) - (a.out_seq ?? 0))[0];
  if (!last) return;
  const admin = createAdminClient();
  await admin.from("entries").update({ out_seq: null }).eq("id", last.id);
  await logAudit(ctx.user.id, "entry.undo", "game_day", dayId, { player_id: last.player_id, out_seq: last.out_seq });
  await timerAutomation(dayId);
  refresh(dayId);
}

/** Lucky-Loser-Tisch: Teilnahme (10 € Wildcard-Buy-In) an- oder abhaken. */
export async function toggleLuckyLoser(formData: FormData) {
  const found = await entryFor(formData);
  if (!found || found.entry.out_seq == null || found.entry.ll_winner) return;
  await found.admin.from("entries").update({ ll_played: !found.entry.ll_played }).eq("id", found.entry.id);
  refresh(found.entry.game_day_id);
}

/** Wildcard-Gewinner steigt wieder ein (6.000 Chips am Final Table). */
export async function setWildcardWinner(formData: FormData) {
  const found = await entryFor(formData);
  if (!found || !found.entry.ll_played || found.entry.out_seq == null) return;
  const entries = await entriesOf(found.entry.game_day_id);
  if (entries.some((e) => e.ll_winner)) return;
  await found.admin.from("entries").update({ ll_winner: true, out_seq: null }).eq("id", found.entry.id);
  await logAudit(found.ctx.user.id, "entry.wildcard", "game_day", found.entry.game_day_id, {
    player_id: found.entry.player_id,
    previous_out_seq: found.entry.out_seq,
  });
  await timerAutomation(found.entry.game_day_id);
  refresh(found.entry.game_day_id);
}

/** Tische auslosen bzw. die verbliebenen Spieler neu setzen (Finale und ab 9 Verbliebenen an einen Tisch). */
export async function drawTables(formData: FormData) {
  const ctx = await requireDayControl();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status !== "live" || !mayRun(ctx, day)) return;
  const entries = await entriesOf(dayId);
  const active = activeEntries(entries);
  if (active.length === 0) return;
  const reseat = active.length < entries.length;
  const seats = drawSeats(
    active.map((e) => e.player_id),
    Math.random,
    day.kind === "final" || (reseat && active.length <= 9),
  );
  const admin = createAdminClient();
  await Promise.all(
    seats.map((s) =>
      admin.from("entries").update({ table_no: s.table_no, seat_no: s.seat_no }).eq("game_day_id", dayId).eq("player_id", s.player_id),
    ),
  );
  await logAudit(ctx.user.id, reseat ? "gameday.reseat" : "gameday.draw", "game_day", dayId, { players: seats.length });
  refresh(dayId);
}

/** Abschließen: Plätze und Punkte in die Ergebnisse übernehmen. */
export async function closeGameDay(formData: FormData) {
  const ctx = await requireDayControl();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status !== "live" || !mayRun(ctx, day)) return;
  const entries = await entriesOf(dayId);
  const places = computePlaces(entries);
  if (!places) return;
  const wildcard = day.kind === "regular" && entries.some((e) => e.ll_winner);
  const rows = entries.map((e) => {
    const place = places.get(e.player_id) ?? null;
    return {
      game_day_id: dayId,
      player_id: e.player_id,
      place,
      points: day.kind === "regular" ? pointsFor(place, wildcard) : 0,
      rebuys: e.rebuys,
      lucky_loser: e.ll_played,
      source: "live" as const,
    };
  });
  const admin = createAdminClient();
  const { error } = await admin.from("results").upsert(rows, { onConflict: "game_day_id,player_id" });
  if (error) throw new Error(error.message);
  const { data: stale } = await admin.from("results").select("id, player_id").eq("game_day_id", dayId);
  const keep = new Set(entries.map((e) => e.player_id));
  const remove = (stale ?? []).filter((r) => !keep.has(r.player_id)).map((r) => r.id);
  if (remove.length) await admin.from("results").delete().in("id", remove);
  await admin
    .from("game_days")
    .update({ status: "closed", participants: entries.length, wildcard: day.kind === "regular" ? wildcard : null })
    .eq("id", dayId);
  if (day.kind === "final") await admin.from("cycles").update({ ends_on: day.played_on }).eq("id", day.cycle_id);
  else await admin.from("cycles").update({ ends_on: day.played_on }).eq("id", day.cycle_id).eq("status", "running");
  const winner = [...places.entries()].find(([, p]) => p === 1)?.[0];
  await logAudit(ctx.user.id, "gameday.close", "game_day", dayId, { participants: entries.length, wildcard, winner: winner ?? null });
  refresh(dayId);
  redirect(`/spieltage/${dayId}`);
}

/** Abgeschlossenen Spieltag zur Korrektur wieder öffnen, nur Super-Admins (Ergebnisse werden beim erneuten Abschluss neu geschrieben). */
export async function reopenGameDay(formData: FormData) {
  const ctx = await requireSuperadmin();
  const dayId = id.parse(str(formData, "id"));
  const day = await loadDay(dayId);
  if (!day || day.status !== "closed") return;
  const admin = createAdminClient();
  const { count } = await admin.from("entries").select("id", { count: "exact", head: true }).eq("game_day_id", dayId);
  if (!count) return; // importierte Spieltage ohne Live-Erfassung bleiben unverändert
  await admin.from("results").delete().eq("game_day_id", dayId).eq("source", "live");
  await admin.from("game_days").update({ status: "live" }).eq("id", dayId);
  await logAudit(ctx.user.id, "gameday.reopen", "game_day", dayId, { number: day.number });
  refresh(dayId);
  redirect(`/spieltage/${dayId}/leitung`);
}
