export type LoginFailureReason = "invalid_credentials" | "not_confirmed" | "blocked" | "rate_limit" | "other";

/** Ordnet einen Supabase-Auth-Fehler einem Grund für das Fehlversuch-Protokoll zu (Tagesbericht). */
export function loginFailureReason(error: { message: string; code?: string }): LoginFailureReason {
  const code = error.code ?? "";
  const msg = error.message.toLowerCase();
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) return "invalid_credentials";
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) return "not_confirmed";
  if (code === "user_banned" || msg.includes("banned")) return "blocked";
  if (code.includes("rate_limit") || msg.includes("rate limit")) return "rate_limit";
  return "other";
}
