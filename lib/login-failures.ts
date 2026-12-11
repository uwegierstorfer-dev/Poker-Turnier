import "server-only";
import type { LoginFailureReason } from "@/lib/login-failure-reason";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Protokolliert eine fehlgeschlagene Anmeldung für den Tagesbericht (Tabelle login_failures, 30 Tage).
 * Fehler werden nur geloggt und brechen die Anmeldung nie ab.
 */
export async function logLoginFailure(email: string, reason: LoginFailureReason) {
  try {
    const { error } = await createAdminClient()
      .from("login_failures")
      .insert({ email: email.slice(0, 320), reason });
    if (error) console.error("Fehlversuch-Protokoll fehlgeschlagen:", error.message);
  } catch (e) {
    console.error("Fehlversuch-Protokoll fehlgeschlagen:", e);
  }
}
