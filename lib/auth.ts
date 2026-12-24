import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Tables } from "@/lib/database.types";
import { mfaGate } from "@/lib/mfa";
import { isAdminRole, isDirectorRole, isTimerRole } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

export type Profile = Tables<"profiles">;

/** Eingeloggter Nutzer samt Profil (auch wenn noch nicht freigegeben); leitet sonst zum Login um. */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile) {
    // Sollte nicht vorkommen (Trigger legt das Profil an); sicherheitshalber abmelden.
    await supabase.auth.signOut();
    redirect("/login");
  }
  if (profile.status === "blocked") {
    await supabase.auth.signOut();
    redirect("/login?hinweis=gesperrt");
  }

  // Zwei-Faktor: Das Token hat getUser() eben beim Server geprüft; die Stufe (aal) steht in diesem Token.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const adminRole = profile.status === "active" && isAdminRole(profile.role);
  const gate = mfaGate({ aal: aal?.currentLevel, factors: user.factors, adminRole });
  if (gate === "challenge") redirect("/zwei-faktor");

  return {
    supabase,
    user,
    profile,
    /** Admin-Rechte gelten nur mit bestätigter Zwei-Faktor-Anmeldung. */
    isAdmin: adminRole && gate === "ok",
    /** Admin, der die Zwei-Faktor-Anmeldung erst einrichten muss. */
    adminNeedsMfa: gate === "setup",
  };
});

/**
 * Freigegebenes Mitglied; nicht freigegebene Konten landen auf der Warteseite.
 * Timer-Konten dürfen nur auf Seiten mit `allowTimer` (Timer, TV-Ansicht), sonst geht es zum Timer.
 */
export async function requireMember(opts: { allowTimer?: boolean } = {}) {
  const ctx = await requireUser();
  if (ctx.profile.status !== "active") redirect("/freigabe");
  const isTimer = isTimerRole(ctx.profile.role);
  if (isTimer && !opts.allowTimer) redirect("/timer");
  /** Spieltage durchführen: Admins (mit Zwei-Faktor) und Spielleiter; je Spieltag zusätzlich `canRunDay` prüfen. */
  const canRunDays = ctx.isAdmin || isDirectorRole(ctx.profile.role);
  return { ...ctx, isTimer, canRunDays, canControlTimer: canRunDays || isTimer };
}

/** Timer bedienen: Admins (mit Zwei-Faktor), Spielleiter und Timer-Konten. */
export async function requireTimerControl() {
  const ctx = await requireMember({ allowTimer: true });
  if (ctx.adminNeedsMfa) redirect("/profil/zwei-faktor?pflicht=1");
  if (!ctx.canControlTimer) redirect("/timer");
  return ctx;
}

/** Spieltag durchführen (Start, Live-Erfassung, Abschluss): Admins (mit Zwei-Faktor) und Spielleiter. */
export async function requireDayControl() {
  const ctx = await requireMember();
  if (ctx.adminNeedsMfa) redirect("/profil/zwei-faktor?pflicht=1");
  if (!ctx.canRunDays) redirect("/");
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireMember();
  if (ctx.adminNeedsMfa) redirect("/profil/zwei-faktor?pflicht=1");
  if (!ctx.isAdmin) redirect("/");
  return ctx;
}

export async function requireSuperadmin() {
  const ctx = await requireAdmin();
  if (ctx.profile.role !== "superadmin") redirect("/admin");
  return ctx;
}

/** Anzeigename: Spielername, sonst Vorname, sonst E-Mail-Teil vor dem @. */
export function displayName(p: Pick<Profile, "nickname" | "first_name" | "email">): string {
  return p.nickname || p.first_name || p.email.split("@")[0];
}
