import { redirect } from "next/navigation";
import { Button } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { logout } from "../actions";
import { AuthCard } from "../auth-card";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const { profile } = await requireUser();
  if (profile.status === "active") redirect("/");
  const t = await getDictionary();
  return (
    <AuthCard title={t.auth.pendingTitle}>
      <p className="text-sm leading-relaxed text-muted-foreground">{t.auth.pendingText}</p>
      <form action={logout} className="mt-6">
        <Button type="submit" variant="secondary" className="w-full">
          {t.nav.logout}
        </Button>
      </form>
    </AuthCard>
  );
}
