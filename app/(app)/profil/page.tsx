import Link from "next/link";
import { logout } from "@/app/(auth)/actions";
import { LocaleSwitch } from "@/components/locale-switch";
import { Alert, Badge, Button, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { canDownload, canRequestData, exportUntil } from "@/lib/account-requests";
import type { Tables } from "@/lib/database.types";
import { fmt, getDictionary, getLocale } from "@/lib/i18n";
import { PushSwitch } from "@/components/push-switch";
import { SubmitButton } from "@/components/submit-button";
import { getVapidKeys } from "@/lib/env";
import { hasVerifiedTotp } from "@/lib/mfa";
import { setStatsVisibility, withdrawAccountRequest } from "./actions";
import { AccountRequestForm } from "./account-request";
import { DeleteAccountForm } from "./delete-account";
import { ProfileForm } from "./profile-form";

export default async function ProfilePage() {
  const [{ profile, supabase, user }, t, locale] = await Promise.all([requireMember(), getDictionary(), getLocale()]);
  const mfaActive = hasVerifiedTotp(user.factors);
  const { data: player } = profile.player_id
    ? await supabase.from("players").select("id, nickname, stats_public").eq("id", profile.player_id).maybeSingle()
    : { data: null };

  const vapid = getVapidKeys();

  const { data: requests } = await supabase
    .from("account_requests")
    .select("*")
    .eq("user_id", user.id)
    .neq("status", "withdrawn")
    .order("created_at", { ascending: false })
    .limit(50);
  const exportReq = requests?.find((r) => r.kind === "export");
  const deleteReq = requests?.find((r) => r.kind === "delete");
  // eslint-disable-next-line react-hooks/purity -- Serverkomponente, Zeitpunkt des Aufrufs ist gewollt
  const downloadUntil = canDownload(exportReq, Date.now()) ? exportUntil(exportReq) : null;
  const dateFmt = new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", { dateStyle: "medium", timeZone: "Europe/Berlin" });
  const date = (d: string | Date) => dateFmt.format(new Date(d));

  /** Stand eines offenen oder abgelehnten Antrags. */
  const requestInfo = (r: Tables<"account_requests"> | undefined) => {
    if (r?.status === "open")
      return (
        <Alert tone="warning" className="flex flex-col items-start gap-3">
          <span>{fmt(t.account.openSince, { date: date(r.created_at) })}</span>
          {r.reason ? <span className="whitespace-pre-line">{t.account.yourReason}: {r.reason}</span> : null}
          <form action={withdrawAccountRequest}>
            <input type="hidden" name="id" value={r.id} />
            <SubmitButton size="sm" variant="secondary">
              {t.account.withdraw}
            </SubmitButton>
          </form>
        </Alert>
      );
    if (r?.status === "rejected")
      return (
        <Alert tone="warning" className="flex flex-col items-start gap-2">
          <span>{fmt(t.account.rejectedOn, { date: date(r.decided_at!) })}</span>
          <span className="whitespace-pre-line">{t.account.adminReason}: {r.decision_reason}</span>
          <span>{t.account.rejectedRights}</span>
        </Alert>
      );
    return null;
  };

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
      {canRequestData(profile.role) ? (
        <Card className="rail">
          <CardHeader title={t.account.title} description={t.account.hint} />
          <CardBody className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">{t.account.exportTitle}</h3>
              <p className="text-sm text-muted-foreground">{t.account.exportHint}</p>
              {downloadUntil ? (
                <Alert tone="success" className="flex flex-col items-start gap-3">
                  <span>{fmt(t.account.approvedUntil, { date: date(downloadUntil) })}</span>
                  {exportReq?.decision_reason ? <span>{t.account.adminReason}: {exportReq.decision_reason}</span> : null}
                  {/* Download per normalem Link, damit der Browser die Datei speichert */}
                  <a href="/export/meine-daten" className="inline-flex items-center rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted">
                    {t.account.exportButton}
                  </a>
                </Alert>
              ) : (
                <>
                  {requestInfo(exportReq)}
                  {exportReq?.status === "open" ? null : <AccountRequestForm t={t} kind="export" />}
                </>
              )}
            </div>
            <div className="flex flex-col gap-3 border-t border-border pt-5">
              <h3 className="text-sm font-semibold text-danger">{t.account.deleteTitle}</h3>
              <p className="text-sm text-muted-foreground">{t.account.deleteHint}</p>
              <p className="text-sm text-muted-foreground">{t.account.deletePending}</p>
              {requestInfo(deleteReq)}
              {deleteReq?.status === "open" ? null : <DeleteAccountForm t={t} />}
            </div>
          </CardBody>
        </Card>
      ) : (
        <p className="text-sm text-muted-foreground">{t.account.serviceAccount}</p>
      )}
    </div>
  );
}
