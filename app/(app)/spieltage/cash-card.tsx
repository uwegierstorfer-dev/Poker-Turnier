import { Card, CardBody, CardHeader } from "@/components/ui";
import type { EntryRow, GameDay } from "@/lib/game-days";
import { fmt, type Dictionary } from "@/lib/i18n";
import { gameDayCash, PAYOUT_FINAL, splitPrize } from "@/lib/tournament";

const euro = (n: number) => `${n.toLocaleString("de-DE")} €`;

/** Kasse eines Spieltags bzw. Auszahlung des Finales. Nur für Admins einbinden. */
export function CashCard({ t, day, entries, pot }: { t: Dictionary; day: GameDay; entries: EntryRow[]; pot: number }) {
  if (day.kind === "final") {
    const payouts = splitPrize(pot, PAYOUT_FINAL);
    return (
      <Card className="rail">
        <CardHeader title={t.gameDays.cash.title} description={t.gameDays.cash.onlyAdmins} />
        <CardBody className="flex flex-col gap-3 text-sm">
          <Row label={t.gameDays.cash.finalPotTotal} value={euro(pot)} strong />
          <Payouts t={t} payouts={payouts} />
        </CardBody>
      </Card>
    );
  }
  const cash = gameDayCash(day, entries);
  return (
    <Card className="rail">
      <CardHeader title={t.gameDays.cash.title} description={t.gameDays.cash.onlyAdmins} />
      <CardBody className="flex flex-col gap-3 text-sm">
        <p className="text-muted-foreground">
          {[
            fmt(t.gameDays.cash.paidCount, { n: cash.paid }),
            fmt(t.gameDays.cash.rebuyCount, { n: cash.rebuys }),
            cash.wildcard ? fmt(t.gameDays.cash.wildcardCount, { n: cash.wildcard }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <Row label={t.gameDays.cash.income} value={euro(cash.income)} />
        <Row label={t.gameDays.cash.finalPot} value={euro(cash.finalPot)} />
        <Row label={t.gameDays.cash.prize} value={euro(cash.prize)} strong />
        <Payouts t={t} payouts={cash.payouts} />
        <Row label={t.gameDays.cash.finalPotTotal} value={euro(pot)} />
      </CardBody>
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className={strong ? "font-semibold tabular-nums" : "tabular-nums"}>{value}</span>
    </div>
  );
}

function Payouts({ t, payouts }: { t: Dictionary; payouts: number[] }) {
  return (
    <div className="rounded-lg border border-border/70 p-3">
      <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">{t.gameDays.cash.payout}</p>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {payouts.map((p, i) => (
          <div key={i} className="flex justify-between">
            <span className="text-muted-foreground">{fmt(t.gameDays.cash.place, { n: i + 1 })}</span>
            <span className="tabular-nums">{euro(p)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
