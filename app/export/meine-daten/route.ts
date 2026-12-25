import { canDownload, canRequestData } from "@/lib/account-requests";
import { requireMember } from "@/lib/auth";
import { redirect } from "next/navigation";
import { berlinTime, isoDate, xlsxResponse } from "@/lib/excel";
import type { Tables } from "@/lib/database.types";
import { dayTitle } from "@/lib/game-days";
import { getDictionary } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";

const asDate = (v: string | null) => (v ? { value: berlinTime(v), format: "dd.mm.yyyy hh:mm" } : null);
const asDay = (v: string | null) => (v ? { value: isoDate(v)!, format: "dd.mm.yyyy" } : null);

/** Datenauskunft (Art. 15/20 DSGVO): alle zum eigenen Konto gespeicherten Daten als Excel, nach Freigabe durch einen Admin. */
export async function GET() {
  const { profile } = await requireMember();
  if (!canRequestData(profile.role)) redirect("/profil");
  const t = await getDictionary();
  const a = t.account;
  const db = createAdminClient();
  const pid = profile.player_id;

  const { data: requests } = await db.from("account_requests").select("*").eq("user_id", profile.id).order("created_at", { ascending: false });
  // Maßgeblich ist wie im Profil der neueste, nicht zurückgezogene Auskunftsantrag.
  if (!canDownload(requests?.find((r) => r.kind === "export" && r.status !== "withdrawn"), Date.now())) redirect("/profil");

  const [player, devices, regs, results, audit] = await Promise.all([
    pid ? db.from("players").select("nickname, first_name, last_name, stats_public").eq("id", pid).maybeSingle() : { data: null },
    db.from("push_subscriptions").select("endpoint, user_agent, created_at, last_used_at").eq("user_id", profile.id).order("created_at"),
    pid
      ? db.from("registrations").select("status, rank, created_at, game_days(number, played_on, kind, cycles(label))").eq("player_id", pid)
      : { data: [] },
    pid
      ? db.from("results").select("place, points, rebuys, lucky_loser, game_days(number, played_on, kind, cycles(label))").eq("player_id", pid)
      : { data: [] },
    db
      .from("audit_log")
      .select("at, action, entity, details")
      .or(`actor_id.eq.${profile.id},entity_id.eq.${profile.id}${pid ? `,entity_id.eq.${pid}` : ""}`)
      .order("at")
      .limit(5000),
  ]);

  type Day = { number: number; played_on: string | null; kind: Tables<"game_days">["kind"]; cycles: { label: string } | null } | null;
  const dayLabel = (d: Day) => (d ? `${d.cycles?.label ?? ""} · ${d.kind === "regular" ? d.number : dayTitle(t, d)}` : "");
  const byDate = <T extends { game_days: Day }>(rows: T[]) =>
    [...rows].sort((x, y) => (x.game_days?.played_on ?? "").localeCompare(y.game_days?.played_on ?? ""));

  const p = player.data;
  const audits = t.audit as Record<string, string>;
  return xlsxResponse(`Meine_Daten_${profile.nickname ?? "Konto"}.xlsx`, [
    {
      sheet: a.sheetAccount,
      header: [a.field, a.value],
      widths: [30, 40],
      rows: [
        [a.email, profile.email],
        [a.firstName, profile.first_name],
        [a.lastName, profile.last_name],
        [a.nickname, profile.nickname],
        [a.phone, profile.phone],
        [a.locale, profile.locale],
        [a.role, t.roles[profile.role]],
        [a.status, t.status[profile.status]],
        [a.createdAt, asDate(profile.created_at)],
        [a.approvedAt, asDate(profile.approved_at)],
        [t.admin.privacyAck, asDate(profile.privacy_accepted_at)],
        [`${t.admin.privacyAck} (Version)`, profile.privacy_version],
        [a.player, p ? [p.nickname, [p.first_name, p.last_name].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : null],
        [a.statsPublic, p ? (p.stats_public ? t.common.yes : t.common.no) : null],
      ],
    },
    {
      sheet: a.sheetDevices,
      header: [a.device, a.pushService, a.createdAt, a.lastUsed],
      widths: [50, 30, 18, 18],
      rows: (devices.data ?? []).map((d) => [d.user_agent, new URL(d.endpoint).hostname, asDate(d.created_at), asDate(d.last_used_at)]),
    },
    {
      sheet: a.sheetRegistrations,
      header: [a.gameDay, a.date, a.regStatus],
      widths: [24, 14, 16],
      rows: byDate((regs.data ?? []) as unknown as { status: string; game_days: Day }[]).map((r) => [
        dayLabel(r.game_days),
        asDay(r.game_days?.played_on ?? null),
        (t.gameDays as unknown as Record<string, string>)[r.status] ?? r.status,
      ]),
    },
    {
      sheet: a.sheetResults,
      header: [a.gameDay, a.date, t.stats.rank, t.stats.points, t.export.rebuys, t.export.luckyLoser],
      widths: [24, 14, 8, 10, 10, 12],
      rows: byDate(
        (results.data ?? []) as unknown as { place: number | null; points: number; rebuys: number; lucky_loser: boolean; game_days: Day }[],
      ).map((r) => [dayLabel(r.game_days), asDay(r.game_days?.played_on ?? null), r.place, r.points, r.rebuys, r.lucky_loser ? t.common.yes : ""]),
    },
    {
      sheet: t.admin.requests,
      header: [a.date, a.action, a.status, t.admin.memberReason, a.adminReason],
      widths: [18, 20, 16, 50, 50],
      rows: [...(requests ?? [])].reverse().map((r) => [
        asDate(r.created_at),
        t.admin.requestKind[r.kind],
        t.admin.requestStatus[r.status],
        r.reason,
        r.decision_reason,
      ]),
    },
    {
      sheet: a.sheetAudit,
      header: [a.date, a.action, a.details],
      widths: [18, 34, 60],
      rows: (audit.data ?? []).map((l) => [asDate(l.at), audits[l.action] ?? l.action, l.details ? JSON.stringify(l.details) : ""]),
    },
  ]);
}
