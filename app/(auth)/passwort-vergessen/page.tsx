import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import { AuthCard } from "../auth-card";
import { ForgotPasswordForm } from "../forms";

export default async function ForgotPasswordPage() {
  const t = await getDictionary();
  return (
    <AuthCard
      title={t.auth.forgotTitle}
      subtitle={t.auth.forgotSubtitle}
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          {t.common.back}
        </Link>
      }
    >
      <ForgotPasswordForm t={t.auth} />
    </AuthCard>
  );
}
