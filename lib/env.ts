/**
 * Zugriff auf Umgebungsvariablen zur Laufzeit.
 *
 * Bewusst über dynamische Namen gelesen, damit Next.js nichts beim Build
 * einbettet: Auf Hostinger können die Variablen so jederzeit geändert werden,
 * ohne neu zu bauen. Mehrere Namen werden akzeptiert, weil die Hostinger-
 * Supabase-Verbindung eigene Variablennamen anlegen kann.
 */

function pick(names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name];
    if (value && value.trim() !== "") return value.trim();
  }
  return undefined;
}

function required(label: string, names: string[]): string {
  const value = pick(names);
  if (!value) {
    throw new Error(
      `Umgebungsvariable fehlt: ${label}. Erwartet wird eine von: ${names.join(", ")}`,
    );
  }
  return value;
}

export function getSupabaseUrl(): string {
  return required("Supabase-URL", ["SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"]);
}

export function getPublishableKey(): string {
  return required("Supabase Publishable Key", [
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ]);
}

export function getSecretKey(): string {
  return required("Supabase Secret Key", [
    "SUPABASE_SECRET_KEY",
    // Name, unter dem die Hostinger-Supabase-Verbindung den Secret Key anlegt
    "SUPABASE_API_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_SERVICE_KEY",
  ]);
}

/** Öffentliche Basis-URL der App (für Links in E-Mails), optional. */
export function getConfiguredSiteUrl(): string | undefined {
  return pick(["SITE_URL", "NEXT_PUBLIC_SITE_URL"])?.replace(/\/+$/, "");
}

/**
 * Schlüssel (32 Byte, Base64 oder Hex) zum Verschlüsseln vertraulicher Einstellungen wie des SMTP-Passworts.
 * Nur serverseitig verwenden.
 */
export function getSettingsKey(): Buffer {
  const raw = required("Schlüssel für Einstellungen", ["SETTINGS_ENCRYPTION_KEY"]);
  const key = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("SETTINGS_ENCRYPTION_KEY muss 32 Byte lang sein (64 Hex-Zeichen oder Base64).");
  return key;
}
