import Link from "next/link";
import { Alert, Card, CardBody, CardHeader } from "@/components/ui";
import { euro, type CycleCash } from "@/lib/cash";
import { formatDate } from "@/lib/format";
import { dayTitle } from "@/lib/game-days";
import { fmt, type Dictionary, type Locale } from "@/lib/i18n";
import { splitPrize } from "@/lib/tournament";
import { GameDayCashForm } from "./forms";

/** Auszahlung des Finales aus dem Finaltopf des Zyklus. */
export function FinalCashCard({ t, cash }: { t: Dictionary; cash: CycleCash }) {
  const c = t.gameDays.cash;
  const { payouts, rest } = splitPrize(cash.pot, cash.settings.final_payout);
  return (
    <Card className="rail">
      <CardHeader title={t.gameDays.final} />
      <CardBody className="flex flex-col gap-3 text-sm">
        <Row label={c.finalPotTotal} value={euro(cash.pot)} strong />
        <Payouts t={t} payouts={payouts} />
        {rest ? <Row label={c.rest} value={euro(rest)} /> : null}
      </CardBody>
    </Card>
  );
}

/** Kasse eines Spieltags mit Auszahlung und Bearbeitung. Nur für Admins einbinden. */
export function CashCard({
  t,
  locale,
  row,
  settings: s,
  canEdit,
}: {
  t: Dictionary;
  locale: Locale;
  row: CycleCash["days"][number];
  settings: CycleCash["settings"];
  canEdit: boolean;
}) {
  if (!row.cash) return null;
  const c = t.gameDays.cash;
  const { cash: k } = row;
  return (
    <Card id={`tag-${row.id}`} className="rail scroll-mt-28 xl:scroll-mt-20">
      <CardHeader
        title={
          <Link href={`/spieltage/${row.id}`} className="hover:underline">
            {dayTitle(t, row)}
          </Link>
        }
        description={row.played_on ? formatDate(row.played_on, locale) : undefined}
      />
      <CardBody className="flex flex-col gap-3 text-sm">
        <p className="text-muted-foreground">
          {[
            `${fmt(c.paidCount, { n: k.paid })} × ${euro(s.buy_in + s.final_fee)}`,
            `${fmt(c.rebuyCount, { n: k.rebuys })} × ${euro(s.rebuy_fee)}`,
            k.wildcard ? `${fmt(c.wildcardCount, { n: k.wildcard })} × ${euro(s.wildcard_fee)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {!row.imported ? <p className="text-xs text-muted-foreground">{c.paidOnly}</p> : null}
        <Row label={c.income} value={euro(k.income)} />
        <Row label={row.expenses_note ? `${c.expenses} (${row.expenses_note})` : c.expenses} value={k.expenses ? `− ${euro(k.expenses)}` : euro(0)} />
        <Row label={c.finalPot} value={k.finalPot ? `− ${euro(k.finalPot)}` : euro(0)} />
        {row.final_pot_waived ? (
          <p className="text-xs text-warning">
            {t.gameDays.cashPage.waived}: {row.waive_reason}
          </p>
        ) : null}
        <Row label={c.prize} value={euro(k.prize)} strong />
        {k.prize < 0 ? <Alert tone="warning">{c.negative}</Alert> : null}
        <Payouts t={t} payouts={k.payouts} />
        {k.rest ? <Row label={c.rest} value={euro(k.rest)} /> : null}
        {canEdit ? (
          <details className="border-t border-border/60 pt-3">
            <summary className="cursor-pointer font-medium text-primary">{c.edit}</summary>
            <div className="mt-3">
              <GameDayCashForm
                t={t}
                values={{
                  id: row.id,
                  expenses: row.expenses,
                  expenses_note: row.expenses_note ?? "",
                  final_pot_waived: row.final_pot_waived,
                  waive_reason: row.waive_reason ?? "",
                }}
              />
            </div>
          </details>
        ) : (
          <p className="border-t border-border/60 pt-3 text-xs text-muted-foreground">{c.locked}</p>
        )}
      </CardBody>
    </Card>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className={strong ? "whitespace-nowrap font-semibold tabular-nums" : "whitespace-nowrap tabular-nums"}>{value}</span>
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
      <p className="mt-2 text-xs text-muted-foreground">{t.gameDays.cash.rounded}</p>
    </div>
  );
}
