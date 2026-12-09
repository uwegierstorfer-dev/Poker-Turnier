import { logout } from "@/app/(auth)/actions";
import { LocaleSwitch } from "@/components/locale-switch";
import { Badge, Button, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { getDictionary, getLocale } from "@/lib/i18n";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const [{ profile, supabase }, t, locale] = await Promise.all([requireMember(), getDictionary(), getLocale()]);
  const { data: player } = profile.player_id
    ? await supabase.from("players").select("nickname").eq("id", profile.player_id).maybeSingle()
    : { data: null };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.profile.title} description={t.profile.subtitle} />
      <Card className="rail">
        <CardHeader title={t.profile.personal} />
        <CardBody>
          <ProfileForm
            t={t}
            values={{
              first_name: profile.first_name ?? "",
              last_name: profile.last_name ?? "",
              nickname: profile.nickname ?? "",
              phone: profile.phone ?? "",
            }}
          />
        </CardBody>
      </Card>
      <Card className="rail">
        <CardHeader title={t.profile.account} />
        <CardBody className="flex flex-col gap-4 text-sm">
          <dl className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <dt className="text-muted-foreground">{t.auth.email}</dt>
            <dd>{profile.email}</dd>
            <dt className="text-muted-foreground">{t.profile.role}</dt>
            <dd>
              <Badge tone="primary">{t.roles[profile.role]}</Badge>
            </dd>
            <dt className="text-muted-foreground">{t.profile.linkedPlayer}</dt>
            <dd>{player?.nickname ?? <span className="text-muted-foreground">{t.profile.notLinked}</span>}</dd>
            <dt className="text-muted-foreground">{t.common.language}</dt>
            <dd>
              <LocaleSwitch locale={locale} />
            </dd>
          </dl>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <ButtonLink href="/passwort-neu" variant="secondary">
              {t.profile.changePassword}
            </ButtonLink>
            <form action={logout}>
              <Button type="submit" variant="ghost">
                {t.nav.logout}
              </Button>
            </form>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
