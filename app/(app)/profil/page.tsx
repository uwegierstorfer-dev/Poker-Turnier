import Link from "next/link";
import { logout } from "@/app/(auth)/actions";
import { LocaleSwitch } from "@/components/locale-switch";
import { Badge, Button, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { getDictionary, getLocale } from "@/lib/i18n";
import { PushSwitch } from "@/components/push-switch";
import { SubmitButton } from "@/components/submit-button";
import { getVapidKeys } from "@/lib/env";
import { hasVerifiedTotp } from "@/lib/mfa";
import { setStatsVisibility } from "./actions";
import { DeleteAccountForm } from "./delete-account";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const [{ profile, supabase, user }, t, locale] = await Promise.all([requireMember(), getDictionary(), getLocale()]);
  const mfaActive = hasVerifiedTotp(user.factors);
  const { data: player } = profile.player_id
    ? await supabase.from("players").select("id, nickname, stats_public").eq("id", profile.player_id).maybeSingle()
    : { data: null };

  const vapid = getVapidKeys();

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
      {player ? (
        <Card className="rail">
          <CardHeader title={t.profile.statsTitle} description={player.stats_public ? t.profile.statsPublic : t.profile.statsHidden} />
          <CardBody className="flex flex-wrap items-center gap-3">
            <Badge tone={player.stats_public ? "success" : "neutral"}>{player.stats_public ? t.profile.visible : t.profile.hiddenBadge}</Badge>
            <form action={setStatsVisibility}>
              <input type="hidden" name="visible" value={player.stats_public ? "0" : "1"} />
              <SubmitButton variant="secondary" pendingText={t.common.saving}>
                {player.stats_public ? t.profile.hide : t.profile.show}
              </SubmitButton>
            </form>
            <ButtonLink href={`/spieler/${player.id}`} variant="ghost">
              {t.profile.openStats} →
            </ButtonLink>
          </CardBody>
        </Card>
      ) : null}
      {vapid ? (
        <Card className="rail">
          <CardHeader title={t.push.title} description={t.push.description} />
          <CardBody>
            <PushSwitch publicKey={vapid.publicKey} labels={t.push.states} />
            <Link href="/app-installieren" className="mt-3 inline-block text-sm text-primary hover:underline">
              {t.install.title} →
            </Link>
          </CardBody>
        </Card>
      ) : null}
      <Card className="rail">
        <CardHeader title={t.mfa.title} description={t.mfa.profileHint} />
        <CardBody className="flex flex-wrap items-center gap-3">
          <Badge tone={mfaActive ? "success" : "neutral"}>{mfaActive ? t.mfa.statusOn : t.mfa.statusOff}</Badge>
          <ButtonLink href="/profil/zwei-faktor" variant="secondary">
            {mfaActive ? t.mfa.manage : t.mfa.setUp}
          </ButtonLink>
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
            <dd>{player?.nickname ?? <span className="text-muted-foreground">{profile.role === "user" ? t.profile.notLinked : t.profile.adminNoPlayer}</span>}</dd>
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
      <Card className="rail">
        <CardHeader title={t.account.title} description={t.account.hint} />
        <CardBody className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h3 className="text-sm font-semibold">{t.account.exportTitle}</h3>
            <p className="text-sm text-muted-foreground">{t.account.exportHint}</p>
            <div>
              {/* Download per normalem Link, damit der Browser die Datei speichert */}
              <a
                href="/export/meine-daten"
                className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                {t.account.exportButton}
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-5">
            <h3 className="text-sm font-semibold text-danger">{t.account.deleteTitle}</h3>
            <DeleteAccountForm t={t} />
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
