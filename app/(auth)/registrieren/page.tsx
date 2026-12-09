import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import { AuthCard } from "../auth-card";
import { RegisterForm } from "../forms";

export default async function RegisterPage() {
  const t = await getDictionary();
  return (
    <AuthCard
      title={t.auth.registerTitle}
      subtitle={t.auth.registerSubtitle}
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            {t.auth.login}
          </Link>
        </>
      }
    >
      <RegisterForm t={t.auth} optional={t.common.optional} privacyLabel={t.nav.privacy} />
    </AuthCard>
  );
}
