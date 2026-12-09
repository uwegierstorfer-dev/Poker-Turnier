import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { AuthCard } from "../auth-card";
import { NewPasswordForm } from "../forms";

export default async function NewPasswordPage() {
  await requireUser();
  const t = await getDictionary();
  return (
    <AuthCard title={t.auth.newPasswordTitle}>
      <NewPasswordForm t={t.auth} saving={t.common.saving} />
    </AuthCard>
  );
}
