import { Tabs } from "@/components/tabs";
import { ButtonLink, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { loadCashCycles, loadCycleCash } from "@/lib/cash";
import { fmt, getDictionary } from "@/lib/i18n";
import { cashLock } from "@/lib/roles";
import { CashSettingsForm } from "../forms";

export default async function CashSettingsPage({ searchParams }: { searchParams: Promise<{ zyklus?: string }> }) {
  const [{ profile }, t, { zyklus }] = await Promise.all([requireAdmin(), getDictionary(), searchParams]);
  const cycles = await loadCashCycles();
  const cycle = cycles.find((c) => String(c.number) === zyklus) ?? cycles[0];
  const cash = cycle ? await loadCycleCash(cycle.id) : null;
  const c = t.gameDays.cashPage;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={c.settingsTitle}
        description={t.gameDays.cash.onlyAdmins}
        action={
          <ButtonLink href={cycle ? `/admin/kasse?zyklus=${cycle.number}` : "/admin/kasse"} variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Tabs items={cycles.map((x) => ({ href: `/admin/kasse/einstellungen?zyklus=${x.number}`, label: x.label, active: x.id === cycle?.id }))} />
      <Card className="rail">
        {cycle && cash ? (
          <>
            <CardHeader title={fmt(c.settingsFor, { label: cycle.label })} description={c.settingsHint} />
            <CardBody>
              <CashSettingsForm key={cycle.id} t={t} values={cash.settings} lock={cashLock(profile.role, cycle.status, cash.days)} />
            </CardBody>
          </>
        ) : (
          <EmptyState title={c.noCash} />
        )}
      </Card>
    </div>
  );
}
