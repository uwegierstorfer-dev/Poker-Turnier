import { Card, CardBody, CardHeader, PageHeader, ButtonLink } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { SPECIAL_TABS, tabLabel } from "@/lib/special-rounds";
import { boxLabel, STAT_BOXES } from "@/lib/stats-boxes";
import { MailSettingsForm, OperatorForm, RankingTabsForm, SettingsForm, StatsBoxesForm } from "../forms";

export default async function SettingsPage() {
  const { profile } = await requireAdmin();
  const [t, settings] = await Promise.all([getDictionary(), getAppSettings()]);
  // Vertrauliche Tabelle: nur serverseitig lesen, das Passwort verlässt den Server nie.
  const { data: mail } = await createAdminClient().from("mail_settings").select("*").eq("id", 1).maybeSingle();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.admin.settings} description={t.admin.settingsSubtitle}
        action={
          <ButtonLink href="/admin" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Card className="rail">
        <CardHeader title={t.admin.settings} />
        <CardBody>
          <SettingsForm
            t={t}
            values={{ club_name: settings.club_name, venue: settings.venue ?? "", default_locale: settings.default_locale }}
          />
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={t.admin.statsBoxes} description={t.admin.statsBoxesHint} />
        <CardBody>
          <StatsBoxesForm
            t={t}
            boxes={STAT_BOXES.map((b) => ({ key: b, label: boxLabel(t, b), visible: !settings.stats_hidden.includes(b) }))}
          />
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={t.admin.rankingTabs} description={t.admin.rankingTabsHint} />
        <CardBody>
          <RankingTabsForm
            t={t}
            boxes={SPECIAL_TABS.map((s) => ({ key: s.tab, label: tabLabel(t, s.tab), visible: !settings.rankings_hidden.includes(s.tab) }))}
          />
        </CardBody>
      </Card>
      {profile.role === "superadmin" ? (
        <Card className="rail">
          <CardHeader title={t.legal.operator.title} description={t.legal.operator.hint} />
          <CardBody>
            <OperatorForm
              t={t}
              values={{
                operator_name: settings.operator_name ?? "",
                operator_street: settings.operator_street ?? "",
                operator_city: settings.operator_city ?? "",
                operator_email: settings.operator_email ?? "",
                operator_phone: settings.operator_phone ?? "",
              }}
            />
          </CardBody>
        </Card>
      ) : null}
      <Card className="rail">
        <CardHeader title={t.admin.mail} description={t.admin.mailHint} />
        <CardBody>
          <MailSettingsForm
            t={t}
            hasPassword={Boolean(mail?.smtp_password_enc)}
            values={{
              smtp_host: mail?.smtp_host ?? "",
              smtp_port: mail?.smtp_port ? String(mail.smtp_port) : "",
              smtp_secure: mail?.smtp_secure ?? true,
              smtp_user: mail?.smtp_user ?? "",
              from_name: mail?.from_name ?? "",
              from_email: mail?.from_email ?? "",
            }}
          />
        </CardBody>
      </Card>
    </div>
  );
}
