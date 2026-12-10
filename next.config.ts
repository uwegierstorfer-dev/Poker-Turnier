import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// CSP ohne Nonces (Next.js-Leitfaden „Without Nonces“): Inline-Skripte von Next.js und next-themes sowie
// Inline-Styles brauchen 'unsafe-inline'. Alles wird von der eigenen Domain geladen; Supabase spricht
// der Browser nur für Timer-Synchronisation (Realtime per WebSocket und Serverzeit), daher in connect-src.
// headers() wird beim Build ausgewertet; ohne Variable gilt die Adresse des Projekts (nicht geheim).
const supabaseOrigin = new URL(
  process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://kkooxekntxoquxtuudjx.supabase.co",
).origin;
const supabaseWs = supabaseOrigin.replace(/^http/, "ws");

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin} ${supabaseWs}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // Alle Seiten sind nutzerbezogen und dynamisch, daher das klassische Rendering ohne Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
