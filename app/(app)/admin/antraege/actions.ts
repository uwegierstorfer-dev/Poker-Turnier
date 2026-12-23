"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canDecide, REASON_MAX } from "@/lib/account-requests";
import { otherSuperadmins } from "@/lib/account-requests-server";
import { logAudit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { fmt, getDictionary } from "@/lib/i18n";
import { createAdminClient } from "@/lib/supabase/admin";

export type DecisionState = { error?: string; success?: string };

const input = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().trim().min(1).max(REASON_MAX),
});

/** Antrag freigeben oder ablehnen, immer mit Begründung. Eine freigegebene Löschung wird sofort ausgeführt. */
export async function decideRequest(_prev: DecisionState, formData: FormData): Promise<DecisionState> {
  const { user, profile } = await requireAdmin();
  const t = await getDictionary();
  const parsed = input.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues.some((i) => i.path[0] === "reason") ? t.admin.decisionMissing : t.common.error };
  const { id, decision, reason } = parsed.data;
  const db = createAdminClient();
  const { data: req } = await db.from("account_requests").select("*").eq("id", id).maybeSingle();
  if (!req || req.status !== "open") return { error: t.admin.requestGone };
  const { data: target } = await db.from("profiles").select("id, role, email, player_id").eq("id", req.user_id).maybeSingle();
  if (!target) return { error: t.admin.requestGone };
  if (!canDecide(profile.role, target.role, target.id === user.id, req.kind)) return { error: t.admin.requestNotAllowed };
  const deletes = req.kind === "delete" && decision === "approved";
  if (deletes && target.role === "superadmin" && !(await otherSuperadmins(target.id))) return { error: t.account.deleteLastSuper };

  // Nur ein noch offener Antrag wird entschieden (zurückgezogen oder von jemand anderem entschieden: Abbruch).
  const { data: done } = await db
    .from("account_requests")
    .update({ status: decision, decision_reason: reason, decided_by: user.id, decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "open")
    .select("id")
    .maybeSingle();
  if (!done) return { error: t.admin.requestGone };

  let scrubbed = true;
  if (deletes) {
    const { error } = await db.auth.admin.deleteUser(target.id);
    if (error) {
      await db.from("account_requests").update({ status: "open", decision_reason: null, decided_by: null, decided_at: null }).eq("id", id);
      return { error: t.common.error };
    }
    // Vor- und Nachname beim Spieler und Kontaktdaten im Protokoll entfernen; Spielername und Ergebnisse bleiben.
    const { error: scrubError } = await db.rpc("scrub_deleted_account", { p_user: target.id, p_player: target.player_id, p_email: target.email });
    if (scrubError) {
      console.error("Bereinigung nach Kontolöschung fehlgeschlagen:", scrubError.message);
      scrubbed = false;
    }
  }
  // Protokoll ohne Kontaktdaten; der Antrag selbst verschwindet mit dem Konto.
  await logAudit(user.id, `account.${decision === "approved" ? "approve" : "reject"}_${req.kind}`, "profile", target.id, {
    reason,
    ...(deletes ? { player_id: target.player_id } : {}),
  });
  revalidatePath("/", "layout");
  if (!scrubbed) return { error: fmt(t.admin.scrubFailed, { email: target.email }) };
  return { success: deletes ? fmt(t.admin.decidedDeleted, { email: target.email }) : t.admin.decided };
}
