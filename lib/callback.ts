/**
 * Welcher Hinweis erscheint auf der Login-Seite, wenn ein Link aus einer Mail nicht eingelöst werden konnte?
 *
 * - token_hash-Links (unsere Vorlagen): Scheitert die Prüfung, ist der Link abgelaufen oder schon benutzt.
 * - PKCE-Code-Links: Beim Bestätigen der Registrierung hat Supabase die Adresse schon vor der Weiterleitung
 *   bestätigt; scheitert nur der Code (anderer Browser), ist die Bestätigung trotzdem erfolgt. Bei Passwort-Reset
 *   und Einladung fehlt dagegen die Sitzung, der Link muss neu angefordert werden.
 */
export type CallbackNotice = "bestaetigt" | "link-ungueltig";

export function failureNotice(opts: { viaTokenHash: boolean; type: string | null; next: string }): CallbackNotice {
  if (opts.viaTokenHash) return "link-ungueltig";
  if (opts.type === "recovery" || opts.type === "invite") return "link-ungueltig";
  if (opts.next === "/passwort-neu" || opts.next === "/einladung") return "link-ungueltig";
  return "bestaetigt";
}
