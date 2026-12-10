"use server";

import { z } from "zod";
import { requireMember } from "@/lib/auth";
import { isAllowedPushEndpoint } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

const subscription = z.object({
  endpoint: z.string().max(1000).refine(isAllowedPushEndpoint),
  keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(10).max(100) }),
});

/** Gerät für Push anmelden (je Endpoint ein Eintrag; gehört immer dem angemeldeten Nutzer). */
export async function savePushSubscription(input: unknown, userAgent: string): Promise<boolean> {
  const { profile } = await requireMember();
  const parsed = subscription.safeParse(input);
  if (!parsed.success) return false;
  const admin = createAdminClient();
  const { error } = await admin.from("push_subscriptions").upsert(
    {
      user_id: profile.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      user_agent: userAgent.slice(0, 200),
    },
    { onConflict: "endpoint" },
  );
  return !error;
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const { profile } = await requireMember();
  const admin = createAdminClient();
  await admin.from("push_subscriptions").delete().eq("endpoint", endpoint).eq("user_id", profile.id);
}
