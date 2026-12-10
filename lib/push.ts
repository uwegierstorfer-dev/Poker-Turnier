import "server-only";
import webpush from "web-push";
import { getVapidKeys } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type PushMessage = { title: string; body: string; url: string };

/**
 * Sendet eine Nachricht an alle Geräte der angegebenen Nutzer (nur aktive Mitglieder).
 * Abgelaufene Geräte (404/410) werden entfernt.
 */
export async function sendPush(userIds: string[] | "all", message: PushMessage) {
  const keys = getVapidKeys();
  if (!keys) throw new Error("VAPID keys missing");
  webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
  const admin = createAdminClient();
  let query = admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth, profiles!inner(status)").eq("profiles.status", "active");
  if (userIds !== "all") query = query.in("user_id", userIds.length ? userIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data: subs, error } = await query;
  if (error) throw new Error(error.message);

  const payload = JSON.stringify(message);
  const gone: string[] = [];
  const ok: string[] = [];
  let failed = 0;
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24 });
        ok.push(s.id);
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
        else failed++;
      }
    }),
  );
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", gone);
  if (ok.length) await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", ok);
  return { devices: subs?.length ?? 0, users: new Set((subs ?? []).map((s) => s.user_id)).size, sent: ok.length, removed: gone.length, failed };
}

/** Nur echte Push-Dienste der Browser (verhindert, dass der Server beliebige Adressen aufruft). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^android\.googleapis\.com$/];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && PUSH_HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}
