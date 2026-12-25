import { notFound } from "next/navigation";
import { Alert, Badge, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { hasVerifiedTotp } from "@/lib/mfa";
import { assignableRoles, canDeleteAccount, canManage } from "@/lib/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { ConfirmSubmitButton } from "@/components/submit-button";
import { resetUserMfa } from "../../actions";
import { DeleteServiceAccountForm, EditUserForm } from "../../forms";

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { supabase, profile: me, user }, t] = await Promise.all([params, requireAdmin(), getDictionary()]);
  const { data: p } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const isSelf = p.id === user.id;
  const allowed = canManage(me.role, p.role, isSelf);
  // Faktoren stehen nur in Supabase Auth; lesen nach requireAdmin mit dem Secret Key.
  const { data: authUser } = await createAdminClient().auth.admin.getUserById(p.id);
  const mfaActive = hasVerifiedTotp(authUser.user?.factors);
  const { data: player } = p.player_id ? await supabase.from("players").select("id, nickname").eq("id", p.player_id).maybeSingle() : { data: null };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={displayName(p)}
        description={[p.email, player ? `${t.admin.playerName}: ${player.nickname}` : p.role === "user" ? t.admin.noPlayer : null].filter(Boolean).join(" · ")}
        action={
          <ButtonLink href="/admin/nutzer" variant="secondary">
            {t.common.back}
          </ButtonLink>
        }
      />
      <Card className="rail">
        <CardHeader title={t.admin.editUser} />
        <CardBody>
          {allowed ? (
            <EditUserForm
              t={t}
              roles={assignableRoles(me.role)}
              values={{
                id: p.id,
                first_name: p.first_name ?? "",
                last_name: p.last_name ?? "",
                nickname: p.nickname ?? "",
                phone: p.phone ?? "",
                role: p.role,
              }}
            />
          ) : (
            <Alert tone="warning">{isSelf ? t.admin.selfHint : t.common.noAccess}</Alert>
          )}
        </CardBody>
      </Card>
      <Card className="rail">
        <CardBody className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground">{t.mfa.title}:</span>
          <Badge tone={mfaActive ? "success" : "neutral"}>{mfaActive ? t.mfa.statusOn : t.mfa.statusOff}</Badge>
          {mfaActive && me.role === "superadmin" && !isSelf ? (
            <form action={resetUserMfa}>
              <input type="hidden" name="id" value={p.id} />
              <ConfirmSubmitButton variant="secondary" size="sm" confirmText={t.mfa.resetConfirm} pendingText={t.common.saving}>
                {t.mfa.reset}
              </ConfirmSubmitButton>
            </form>
          ) : null}
        </CardBody>
      </Card>
      <Card className="rail">
        <CardBody className="text-sm">
          <span className="text-muted-foreground">{t.admin.privacyAck}: </span>
          {p.privacy_accepted_at
            ? fmt(t.admin.privacyAckAt, {
                date: new Date(p.privacy_accepted_at).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" }),
                version: p.privacy_version ?? "",
              })
            : t.admin.privacyAckNone}
        </CardBody>
      </Card>
      {canDeleteAccount(me.role, p.role, isSelf) ? (
        <Card className="rail">
          <CardHeader title={t.admin.deleteService} description={t.admin.deleteServiceHint} />
          <CardBody>
            <DeleteServiceAccountForm t={t} id={p.id} confirmText={fmt(t.admin.deleteServiceConfirm, { email: p.email, role: t.roles[p.role] })} />
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
