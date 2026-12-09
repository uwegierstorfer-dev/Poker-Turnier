import { createHash } from "node:crypto";

// Prüft Passwörter gegen die „Pwned Passwords“-Datenbank von HaveIBeenPwned (k-Anonymität):
// Übertragen werden nur die ersten 5 Zeichen des SHA-1-Hashs, nie das Passwort oder der ganze Hash.
// Ersatz für Supabases „Leaked password protection“, die erst ab dem Pro-Plan verfügbar ist.

const RANGE_URL = "https://api.pwnedpasswords.com/range/";
const TIMEOUT_MS = 3000;

export function sha1Upper(value: string): string {
  return createHash("sha1").update(value, "utf8").digest("hex").toUpperCase();
}

/** Liest aus einer Range-Antwort („SUFFIX:ANZAHL“ je Zeile), wie oft das Suffix geleakt wurde. */
export function countInRange(body: string, suffix: string): number {
  const wanted = suffix.toUpperCase();
  for (const line of body.split(/\r?\n/)) {
    const [hashSuffix, count] = line.trim().split(":");
    if (hashSuffix?.toUpperCase() === wanted) return Number.parseInt(count ?? "0", 10) || 0;
  }
  return 0;
}

/**
 * Anzahl der bekannten Leaks für dieses Passwort, oder `null`, wenn der Dienst nicht erreichbar war.
 * Bei `null` lassen die Aufrufer das Passwort zu, damit ein Ausfall von HaveIBeenPwned
 * Registrierung und Passwortwechsel nicht blockiert.
 */
export async function pwnedCount(password: string): Promise<number | null> {
  const hash = sha1Upper(password);
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetch(RANGE_URL + prefix, {
      // Padding verschleiert zusätzlich die Antwortgröße.
      headers: { "Add-Padding": "true", "User-Agent": "poker-turnier" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      console.error("Pwned-Passwords-Prüfung fehlgeschlagen: HTTP", res.status);
      return null;
    }
    return countInRange(await res.text(), suffix);
  } catch (err) {
    console.error("Pwned-Passwords-Prüfung nicht erreichbar:", err instanceof Error ? err.message : err);
    return null;
  }
}

export const PWNED_MESSAGE =
  "Dieses Passwort ist in bekannten Datenlecks aufgetaucht und daher unsicher. Bitte wähle ein anderes.";
