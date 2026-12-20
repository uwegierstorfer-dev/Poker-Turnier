import Link from "next/link";
import { Tabs } from "@/components/tabs";
import { ButtonLink, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { dayTitle, finalPot } from "@/lib/game-days";
import { getDictionary, getLocale } from "@/lib/i18n";
import { getCurrentCycle } from "@/lib/standings";
import { gameDayCash, PAYOUT_FINAL, splitPrize } from "@/lib/tournament";

const euro = (n: number) => `${n.toLocaleString("de-DE")} €`;

export default async function CashPage({ searchParams }: { searchParams: Promise<{ zyklus?: string }> }) {
  const [{ supabase }, t, locale, { zyklus }, current] = await Promise.all([
    requireAdmin(),
    getDictionary(),
    getLocale(),
    searchParams,
    getCurrentCycle(),
  ]);
  const { data: cycles } = await supabase.from("cycles").select("id, number, label").order("number", { ascending: false }).limit(4);
  const cycle = (cycles ?? []).find((c) => String(c.number) === zyklus) ?? (cycles ?? []).find((c) => c.id === current?.id) ?? cycles?.[0];
  const [{ data: days }, pot] = cycle
    ? await Promise.all([
        supabase
          .from("game_days")
          .select("*, entries(paid, rebuys, ll_played), results(count)")
          .eq("cycle_id", cycle.id)
          .neq("status", "planned")
          .in("kind", ["regular", "final"])
          .order("number"),
        finalPot(cycle.id),
      ])
    : [{ data: [] }, 0];

  const rows = (days ?? []).map((d) => {
    const participants = (d.results as unknown as { count: number }[])[0]?.count ?? 0;
    const live = d.entries.length > 0 && d.kind === "regular";
    const cash = live ? gameDayCash(d, d.entries) : null;
    return { d, participants: live ? d.entries.length : participants, cash, share: cash ? cash.finalPot : participants * d.final_fee };
  });
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.gameDays.cash.title}
        description={t.admin.cashSubtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Tabs
        items={(cycles ?? []).map((c) => ({ href: `/admin/kasse?zyklus=${c.number}`, label: c.label, active: c.id === cycle?.id }))}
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
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.prize}</th>
                    <th className="px-3 py-2 text-right font-medium">{t.gameDays.cash.finalPot}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ d, participants, cash, share }) => (
                    <tr key={d.id} className="border-b border-border/60">
                      <td className="px-3 py-2">
                        <Link href={`/spieltage/${d.id}`} className="font-medium text-primary hover:underline">
                          {dayTitle(t, d)}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {d.played_on ? formatDate(d.played_on, locale) : ""}
                          {!cash && d.kind === "regular" ? ` · ${t.gameDays.cashPage.imported}` : ""}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{participants}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{cash ? euro(cash.income) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{cash ? euro(cash.prize) : ""}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{d.kind === "regular" && d.status === "closed" ? euro(share) : ""}</td>
                    </tr>
                  ))}
                  <tr className="font-semibold">
                    <td className="px-3 py-2">{t.gameDays.cashPage.total}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{sum((r) => (r.d.kind === "regular" ? r.participants : 0))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((r) => r.cash?.income ?? 0))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(sum((r) => r.cash?.prize ?? 0))}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{euro(pot)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={`${t.gameDays.final}: ${t.gameDays.cash.payout}`} />
        <CardBody className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:grid-cols-5">
          {splitPrize(pot, PAYOUT_FINAL).map((p, i) => (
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
