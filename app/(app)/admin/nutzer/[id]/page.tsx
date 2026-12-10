import { notFound } from "next/navigation";
import { Alert, ButtonLink, Card, CardBody, CardHeader, PageHeader } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { assignableRoles, canManage } from "@/lib/roles";
import { EditUserForm } from "../../forms";

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { supabase, profile: me, user }, t] = await Promise.all([params, requireAdmin(), getDictionary()]);
  const { data: p } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!p) notFound();
  const isSelf = p.id === user.id;
  const allowed = canManage(me.role, p.role, isSelf);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={displayName(p)}
        description={p.email}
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
    </div>
  );
}
