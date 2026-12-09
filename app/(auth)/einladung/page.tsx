import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { AuthCard } from "../auth-card";
import { InvitationForm } from "../forms";

export default async function InvitationPage() {
  const { profile } = await requireUser();
  const t = await getDictionary();
  return (
    <AuthCard title={t.auth.inviteTitle} subtitle={t.auth.inviteSubtitle}>
      <InvitationForm
        t={t.auth}
        optional={t.common.optional}
        privacyLabel={t.nav.privacy}
        saving={t.common.saving}
        defaults={{
          first_name: profile.first_name ?? "",
          last_name: profile.last_name ?? "",
          nickname: profile.nickname ?? "",
          phone: profile.phone ?? "",
        }}
      />
    </AuthCard>
  );
}
