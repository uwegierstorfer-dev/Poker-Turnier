import { AdminExport } from "@/components/admin-export";
import { DayResults, sortResults } from "@/components/day-results";
import { notFound } from "next/navigation";
import { ClosedDateCard } from "@/app/(app)/spieltage/forms";
import { ButtonLink, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle } from "@/lib/game-days";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { kindHidden } from "@/lib/special-rounds";

export default async function GameDayPage({ params }: { params: Promise<{ nummer: string; spieltag: string }> }) {
  const [{ supabase, profile, isAdmin }, t, locale, p] = await Promise.all([requireMember(), getDictionary(), getLocale(), params]);
  const cycleNo = Number(p.nummer);
  const dayNo = Number(p.spieltag);
  if (!Number.isInteger(cycleNo) || !Number.isInteger(dayNo)) notFound();

  const { data: cycle } = await supabase.from("cycles").select("id, number, label").eq("number", cycleNo).maybeSingle();
  if (!cycle) notFound();
  const { data: day } = await supabase
    .from("game_days")
    .select("id, number, kind, played_on, participants, wildcard, results(id, place, points, rebuys, lucky_loser, source, player_id, players(nickname))")
    .eq("cycle_id", cycle.id)
    .eq("number", dayNo)
    .eq("status", "closed")
    .maybeSingle();
  if (!day) notFound();
  if (!isAdmin && kindHidden((await getAppSettings()).rankings_hidden, day.kind)) notFound();

  const results = sortResults(day.results ?? [], locale);
  const meta = [
    day.played_on ? formatDate(day.played_on, locale) : t.archive.dateUnknown,
    day.participants ? `${day.participants} ${t.archive.participants}` : null,
    day.wildcard ? t.archive.wildcard : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${dayTitle(t, day)} · ${cycle.label}`}
        description={meta.join(" · ")}
        action={
          <>
            {isAdmin ? <AdminExport t={t} href={`/export/spieltag/${day.id}`} /> : null}
            <ButtonLink href={`/archiv/${cycle.number}`} variant="secondary" className="print:hidden">
              {t.archive.backToCycle}
            </ButtonLink>
          </>
        }
      />
      <DayResults t={t} results={results} />
      {isAdmin && profile.role === "superadmin" ? <ClosedDateCard t={t} id={day.id} playedOn={day.played_on} /> : null}
    </div>
  );
}
