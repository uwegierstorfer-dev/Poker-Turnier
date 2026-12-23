import Link from "next/link";
import { Tabs } from "@/components/tabs";
import { ButtonLink, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { euro, loadCycleCash, loadCashCycles } from "@/lib/cash";
import { dayTitle } from "@/lib/game-days";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getCurrentCycle } from "@/lib/standings";
import { PAYOUT_FINAL, splitPrize } from "@/lib/tournament";

export default async function CashPage({ searchParams }: { searchParams: Promise<{ zyklus?: string }> }) {
  const [, t, locale, { zyklus }, current] = await Promise.all([
    requireAdmin(),
    getDictionary(),
    getLocale(),
    searchParams,
    getCurrentCycle(),
  ]);
  const cycles = await loadCashCycles();
  const cycle = cycles.find((c) => String(c.number) === zyklus) ?? cycles.find((c) => c.id === current?.id) ?? cycles[0];
  const cash = cycle ? await loadCycleCash(cycle.id) : null;
  const rows = (cash?.days ?? []).filter((d) => d.status !== "planned");
  const pot = cash?.pot ?? 0;
  const final = splitPrize(pot, PAYOUT_FINAL);
  const sum = (f: (c: NonNullable<(typeof rows)[number]["cash"]>) => number) => rows.reduce((s, r) => s + (r.cash ? f(r.cash) : 0), 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.gameDays.cash.title}
        description={t.admin.cashSubtitle}
        action={
          <>
            {cycle ? <ButtonLink href={`/admin/kasse/einstellungen?zyklus=${cycle.number}`}>{t.gameDays.cashPage.settings}</ButtonLink> : null}
            <ButtonLink href="/admin" variant="secondary">
              {t.common.back}
            </ButtonLink>
          </>
        }
      />
      <Tabs
        items={cycles.map((c) => ({ href: `/admin/kasse?zyklus=${c.number}`, label: c.label, active: c.id === cycle?.id }))}
      />
      <Card className="rail">
        <CardHeader title={`${t.gameDays.cash.finalPotTotal}: ${euro(pot)}`} description={t.gameDays.cash.onlyAdmins} />
        <CardBody className="px-2 pt-3 sm:px-5">
          {rows.length === 0 ? (
            <EmptyState title={t.gameDays.cashPage.empty} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 font-medium">{t.gameDays.cashPage.day}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cashPage.players}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.income}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.expenses}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.prize}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.finalPot}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((d) => (
                    <tr key={d.id} className="border-b border-border/60 align-top">
                      <td className="px-3 py-2">
                        <Link href={`/spieltage/${d.id}`} className="font-medium text-primary hover:underline">
                          {dayTitle(t, d)}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {d.played_on ? formatDate(d.played_on, locale) : ""}
                          {d.imported && d.cash ? ` · ${t.gameDays.cashPage.imported}` : ""}
                        </span>
                        {d.expenses && d.expenses_note ? (
                          <p className="text-xs text-muted-foreground">
                            {t.gameDays.cash.expenses}: {d.expenses_note}
                          </p>
                        ) : null}
                        {d.final_pot_waived ? (
                          <p className="text-xs text-warning">
                            {t.gameDays.cashPage.waived}: {d.waive_reason}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.participants}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.cash ? euro(d.cash.income) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.cash ? euro(d.cash.expenses) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.cash ? euro(d.cash.prize) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.cash ? euro(d.cash.finalPot) : ""}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td className="px-3 py-2">{t.gameDays.cashPage.total}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{rows.reduce((s, r) => s + (r.cash ? r.participants : 0), 0)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((c) => c.income))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((c) => c.expenses))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((c) => c.prize))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((c) => c.finalPot))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={`${t.gameDays.final}: ${t.gameDays.cash.payout}`} description={t.gameDays.cash.rounded} />
        <CardBody className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
          {final.payouts.map((p, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span className="text-muted-foreground">{i + 1}.</span>
              <span className="tabular-nums">{euro(p)}</span>
            </div>
          ))}
        </CardBody>
      </Card>
    </div>
  );
}
