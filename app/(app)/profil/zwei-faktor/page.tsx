import { Alert, Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { ConfirmSubmitButton } from "@/components/submit-button";
import { requireMember } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { hasVerifiedTotp } from "@/lib/mfa";
import { isAdminRole } from "@/lib/roles";
import { removeMfa } from "./actions";
import { EnrollTotp } from "./enroll";

export default async function MfaSettingsPage({ searchParams }: { searchParams: Promise<{ pflicht?: string }> }) {
  const [{ pflicht }, { user, profile }, t] = await Promise.all([searchParams, requireMember(), getDictionary()]);
  const active = hasVerifiedTotp(user.factors);
  const admin = isAdminRole(profile.role);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.mfa.title}
        description={t.mfa.subtitle}
        action={
          <ButtonLink href="/profil" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      {pflicht && !active ? <Alert tone="warning">{t.mfa.requiredForAdmins}</Alert> : null}
      <Card className="rail">
        <CardHeader
          title={t.mfa.statusTitle}
          description={admin ? t.mfa.adminHint : t.mfa.playerHint}
        />
        <CardBody className="flex flex-col gap-4">
          <div>
            <Badge tone={active ? "success" : "neutral"}>{active ? t.mfa.statusOn : t.mfa.statusOff}</Badge>
          </div>
          {active ? (
            admin ? (
              <p className="text-sm text-muted-foreground">{t.mfa.adminCannotRemove}</p>
            ) : (
              <form action={removeMfa}>
                <ConfirmSubmitButton variant="secondary" confirmText={t.mfa.removeConfirm} pendingText={t.common.saving}>
                  {t.mfa.remove}
                </ConfirmSubmitButton>
              </form>
            )
          ) : (
            <EnrollTotp t={t.mfa} saving={t.common.saving} />
          )}
        </CardBody>
      </Card>
    </div>
  );
}
