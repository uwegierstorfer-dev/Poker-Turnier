import Link from "next/link";
import { Alert } from "@/components/ui";
import { getDictionary } from "@/lib/i18n";
import { AuthCard } from "../auth-card";
import { LoginForm } from "../forms";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; hinweis?: string }> }) {
  const [{ next, hinweis }, t] = await Promise.all([searchParams, getDictionary()]);
  const notice =
    hinweis === "bestaetigt"
      ? { tone: "success" as const, text: t.auth.confirmed }
      : hinweis === "link-ungueltig"
        ? { tone: "warning" as const, text: t.auth.linkInvalid }
        : hinweis === "gesperrt"
          ? { tone: "danger" as const, text: t.auth.blocked }
          : hinweis === "geloescht"
            ? { tone: "success" as const, text: t.auth.accountDeleted }
            : hinweis === "code-abgelaufen"
              ? { tone: "warning" as const, text: t.mfa.expired }
              : null;
  return (
    <AuthCard
      title={t.auth.loginTitle}
      subtitle={t.auth.loginSubtitle}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link href="/registrieren" className="font-medium text-primary hover:underline">
            {t.auth.register}
          </Link>
        </>
      }
    >
      {notice ? (
        <Alert tone={notice.tone} className="mb-4">
          {notice.text}
        </Alert>
      ) : null}
      <LoginForm t={t.auth} next={next} />
    </AuthCard>
  );
}
