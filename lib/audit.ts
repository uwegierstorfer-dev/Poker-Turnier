import "server-only";
import type { Json } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";

/** Schreibt einen Eintrag ins Änderungsprotokoll. Fehler werden geloggt, brechen die Aktion aber nicht ab. */
export async function logAudit(
  actorId: string,
  action: string,
  entity: string,
  entityId: string | null,
  details: Record<string, Json | undefined> = {},
) {
  const admin = createAdminClient();
  const { error } = await admin
    .from("audit_log")
    .insert({ actor_id: actorId, action, entity, entity_id: entityId, details: details as NonNullable<Json> });
  if (error) console.error("Protokolleintrag fehlgeschlagen:", error.message);
}
