import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { failureNotice } from "@/lib/callback";
import { hasVerifiedTotp } from "@/lib/mfa";
import { getSiteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/utils";

/**
 * Ziel der Links aus Bestätigungs- und Passwort-Mails.
 * Unterstützt den PKCE-Code (Standard) und token_hash (eigene Mail-Vorlagen).
 *
 * Weiterleitungen nutzen bewusst die öffentliche Adresse (SITE_URL bzw. Forwarded-Header)
 * und nicht request.nextUrl.origin: Hinter dem Hostinger-Proxy wäre das http://0.0.0.0:<port>.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const siteUrl = await getSiteUrl();
  const next = safeNextPath(searchParams.get("next"));
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (hasVerifiedTotp(data.user?.factors)) {
        return NextResponse.redirect(new URL(`/zwei-faktor?next=${encodeURIComponent(next)}`, siteUrl));
      }
      return NextResponse.redirect(new URL(next, siteUrl));
    }
  } else if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      const target = type === "recovery" ? "/passwort-neu" : type === "invite" ? "/einladung" : next;
      // Mit Zwei-Faktor-Anmeldung erst den Code abfragen, dann weiter zum Ziel (z. B. neues Passwort).
      if (hasVerifiedTotp(data.user?.factors)) {
        return NextResponse.redirect(new URL(`/zwei-faktor?next=${encodeURIComponent(target)}`, siteUrl));
      }
      return NextResponse.redirect(new URL(target, siteUrl));
    }
  }

  // Der Link ist abgelaufen, schon benutzt oder wurde in einem anderen Browser geöffnet.
  const target = new URL("/login", siteUrl);
  target.searchParams.set("hinweis", failureNotice({ viaTokenHash: !code && Boolean(tokenHash), type, next }));
  return NextResponse.redirect(target);
}
