import Link from "next/link";
import { AdminExport } from "@/components/admin-export";
import { RankingTable } from "@/components/ranking-table";
import { Tabs } from "@/components/tabs";
import { Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { SPECIAL_TABS } from "@/lib/special-rounds";
import { getCurrentCycle, getStandings } from "@/lib/standings";
import { FinalsOverview } from "./special-rounds";

const TOP_CYCLE = 25;
const TOP_ALL_TIME = 50;
const TOP_TEN = 10;

export default async function RankingsPage({ searchParams }: { searchParams: Promise<{ ansicht?: string; alle?: string }> }) {
  const [{ isAdmin, supabase }, t, locale, sp, cycle, settings] = await Promise.all([
    requireMember(),
    getDictionary(),
    getLocale(),
    searchParams,
    getCurrentCycle(),
    getAppSettings(),
  ]);
  // Reiter Finals nur, wenn Benutzer mindestens eine Runde sehen dürfen (Admins immer).
  const showFinals = isAdmin || SPECIAL_TABS.some((s) => !settings.rankings_hidden.includes(s.tab));
  const finals = showFinals && sp.ansicht === "finals";
  const allTime = sp.ansicht === "allzeit";
  const showAll = allTime && sp.alle === "1";
  const { rows, last } = await getStandings(allTime ? null : (cycle?.id ?? null));
  const limit = allTime ? TOP_ALL_TIME : TOP_CYCLE;
  const visible = showAll ? rows : rows.filter((r) => r.rank <= limit);

  const stand = last
    ? last.played_on
      ? fmt(t.rankings.standAfter, { n: last.number, date: formatDate(last.played_on, locale) })
      : fmt(t.rankings.standAfterNoDate, { n: last.number })
    : null;
  const title = allTime ? `${t.rankings.allTime} Top ${TOP_ALL_TIME}` : `${t.rankings.top25} · ${fmt(t.rankings.cycle, { label: cycle?.label ?? "" })}`;
  const description = allTime ? t.rankings.allCycles : stand;

  return (
    <div>
      <PageHeader
        title={t.rankings.title}
        description={t.rankings.subtitle}
        action={isAdmin && !finals ? <AdminExport t={t} href={allTime ? "/export/rangliste?ansicht=allzeit" : "/export/rangliste"} /> : null}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          items={[
            { href: "/ranglisten", label: t.rankings.top25, active: !allTime && !finals },
            { href: "/ranglisten?ansicht=allzeit", label: t.rankings.allTime, active: allTime },
            ...(showFinals ? [{ href: "/ranglisten?ansicht=finals", label: t.rankings.finals, active: finals }] : []),
          ]}
        />
        {allTime && rows.length > TOP_ALL_TIME ? (
          <Link
            href={showAll ? "/ranglisten?ansicht=allzeit" : "/ranglisten?ansicht=allzeit&alle=1"}
            className="mb-4 text-sm font-medium text-primary hover:underline"
          >
            {showAll ? t.rankings.showTop : fmt(t.rankings.showAll, { n: rows.length })}
          </Link>
        ) : null}
      </div>
      {finals ? (
        <FinalsOverview supabase={supabase} t={t} locale={locale} isAdmin={isAdmin} hidden={settings.rankings_hidden} />
      ) : (
      <>
      <Card className="rail">
        <CardHeader title={title} description={description} />
        <CardBody className="px-2 pb-2 pt-3 sm:px-5">
          {visible.length ? (
            <RankingTable t={t} rows={visible} highlight={allTime ? 0 : TOP_TEN} showTrend showGames={allTime} />
          ) : (
            <EmptyState title={t.rankings.empty} />
          )}
        </CardBody>
      </Card>
      <div className="mt-3 space-y-1 text-xs text-muted-foreground">
        {!allTime ? <p>{t.rankings.topTenHint}</p> : null}
        <p>{t.rankings.tieHint}</p>
        <p>{t.rankings.trendHint}</p>
      </div>
      </>
      )}
    </div>
  );
}
