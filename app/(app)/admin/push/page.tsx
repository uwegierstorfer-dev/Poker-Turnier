import { ButtonLink, Card, CardBody, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getVapidKeys } from "@/lib/env";
import { formatDate } from "@/lib/format";
import { dayTitle } from "@/lib/game-days";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";
import { PushForm } from "./push-form";

export default async function PushAdminPage() {
  const [{ supabase }, t, locale] = await Promise.all([requireAdmin(), getDictionary(), getLocale()]);
  const p = t.push.admin;
  const back = (
    <ButtonLink href="/admin" variant="secondary">
      {t.common.back}
    </ButtonLink>
  );
  if (!getVapidKeys()) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={p.title} description={p.subtitle} action={back} />
        <Card>
          <EmptyState title={p.notConfigured} />
        </Card>
      </div>
    );
  }
  const admin = createAdminClient();
  const [{ data: days }, { data: subs }] = await Promise.all([
    supabase.from("game_days").select("id, number, kind, played_on, starts_at").neq("status", "closed").order("played_on", { ascending: true, nullsFirst: false }),
    admin.from("push_subscriptions").select("user_id, profiles!inner(status)").eq("profiles.status", "active"),
  ]);
  const users = new Set((subs ?? []).map((s) => s.user_id)).size;
  const options = (days ?? []).map((d) => ({
    id: d.id,
    label: dayTitle(t, d),
    date: d.played_on ? formatDate(d.played_on, locale) : "",
    time: d.starts_at?.slice(0, 5) ?? "",
    final: d.kind === "final",
  }));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={p.title} description={p.subtitle} action={back} />
      <Card className="rail">
        <CardHeader title={p.compose} description={fmt(p.reach, { users, devices: subs?.length ?? 0 })} />
        <CardBody>
          <PushForm t={t} days={options} />
        </CardBody>
      </Card>
    </div>
  );
}
