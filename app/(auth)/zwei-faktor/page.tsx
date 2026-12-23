import { redirect } from "next/navigation";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui";
import { getDictionary } from "@/lib/i18n";
import { mfaGate, mfaSecondsLeft } from "@/lib/mfa";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";
import { AuthCard } from "../auth-card";
import { MfaChallengeForm } from "./challenge-form";

/** Zweiter Schritt der Anmeldung: Code aus der Authenticator-App. Bewusst ohne requireUser (das leitet hierher). */
export default async function MfaChallengePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [{ next }, t, supabase] = await Promise.all([searchParams, getDictionary(), createClient()]);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const target = safeNextPath(next);
  if (mfaGate({ aal: aal?.currentLevel, factors: user.factors, adminRole: false }) !== "challenge") redirect(target);

  const now = new Date().getTime();
  return (
    <AuthCard
      title={t.mfa.challengeTitle}
      subtitle={t.mfa.challengeSubtitle}
      footer={
        <form action={logout}>
          <Button type="submit" variant="ghost">
            {t.mfa.useOtherAccount}
          </Button>
        </form>
      }
    >
      <MfaChallengeForm t={t.mfa} next={target} seconds={mfaSecondsLeft(aal?.currentAuthenticationMethods, now)} />
      <p className="mt-4 text-xs text-muted-foreground">{t.mfa.lostDevice}</p>
    </AuthCard>
  );
}
