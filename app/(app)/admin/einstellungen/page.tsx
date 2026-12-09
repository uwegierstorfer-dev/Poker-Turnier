import { Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { getAppSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { MailSettingsForm, SettingsForm } from "../forms";

export default async function SettingsPage() {
  await requireAdmin();
  const [t, settings] = await Promise.all([getDictionary(), getAppSettings()]);
  // Vertrauliche Tabelle: nur serverseitig lesen, das Passwort verlässt den Server nie.
  const { data: mail } = await createAdminClient().from("mail_settings").select("*").eq("id", 1).maybeSingle();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.admin.settings} description={t.admin.settingsSubtitle} />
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
