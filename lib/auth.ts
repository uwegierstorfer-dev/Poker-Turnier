import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Tables } from "@/lib/database.types";
import { isAdminRole } from "@/lib/roles";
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
  return { supabase, user, profile, isAdmin: profile.status === "active" && isAdminRole(profile.role) };
});

/** Freigegebenes Mitglied; nicht freigegebene Konten landen auf der Warteseite. */
export async function requireMember() {
  const ctx = await requireUser();
  if (ctx.profile.status !== "active") redirect("/freigabe");
  return ctx;
}

export async function requireAdmin() {
  const ctx = await requireMember();
  if (!ctx.isAdmin) redirect("/");
  return ctx;
}

export async function requireSuperadmin() {
  const ctx = await requireMember();
  if (ctx.profile.role !== "superadmin") redirect("/admin");
  return ctx;
}

/** Anzeigename: Spielername, sonst Vorname, sonst E-Mail-Teil vor dem @. */
export function displayName(p: Pick<Profile, "nickname" | "first_name" | "email">): string {
  return p.nickname || p.first_name || p.email.split("@")[0];
}
