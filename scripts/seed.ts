/**
 * Legt den ersten Super-Admin an (oder macht ein bestehendes Konto zum Super-Admin).
 *
 *   npm run seed                      # Super-Admin anlegen bzw. sicherstellen
 *   npm run seed -- --reset-password  # zusätzlich ein neues Passwort setzen
 *
 * Benötigt SUPABASE_URL, SUPABASE_SECRET_KEY und ADMIN_EMAIL in .env.local.
 * Ein neues Passwort wird nur in .admin-credentials.local gespeichert (nie ausgegeben).
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { Database } from "../lib/database.types";
import { passwordIssues } from "../lib/password";

config({ path: ".env.local", quiet: true });

const CREDENTIALS_FILE = ".admin-credentials.local";
const url = process.env.SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_API_KEY;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
if (!url || !secret || !email) {
  console.error("Fehlt: SUPABASE_URL, SUPABASE_SECRET_KEY und/oder ADMIN_EMAIL in .env.local");
  process.exit(1);
}

const db = createClient<Database>(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

function strongPassword(): string {
  for (;;) {
    const pw = `${randomBytes(18).toString("base64url")}-A7!`;
    if (passwordIssues(pw).length === 0) return pw;
  }
}

async function findUser(): Promise<string | null> {
  const { data } = await db.from("profiles").select("id").eq("email", email!).maybeSingle();
  return data?.id ?? null;
}

async function main() {
  let id = await findUser();
  let password: string | null = null;

  if (!id) {
    password = strongPassword();
    const { data, error } = await db.auth.admin.createUser({
      email: email!,
      password,
      email_confirm: true,
      user_metadata: { nickname: "Gigges", locale: "de" },
    });
    if (error || !data.user) throw new Error(`Konto konnte nicht angelegt werden: ${error?.message}`);
    id = data.user.id;
    console.log("Super-Admin-Konto angelegt.");
  } else if (process.argv.includes("--reset-password")) {
    password = strongPassword();
    const { error } = await db.auth.admin.updateUserById(id, { password });
    if (error) throw new Error(`Passwort konnte nicht gesetzt werden: ${error.message}`);
    console.log("Neues Passwort gesetzt.");
  } else {
    console.log("Konto existiert bereits; Passwort unverändert.");
  }

  const { error } = await db
    .from("profiles")
    .update({ role: "superadmin", status: "active", approved_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Profil konnte nicht aktualisiert werden: ${error.message}`);

  if (password) {
    writeFileSync(CREDENTIALS_FILE, `E-Mail: ${email}\nPasswort: ${password}\n`, { mode: 0o600 });
    console.log(`Zugangsdaten in ${CREDENTIALS_FILE} gespeichert (bitte nach dem ersten Login ändern).`);
  }
  console.log("Fertig: Rolle Super-Admin, Status aktiv.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
