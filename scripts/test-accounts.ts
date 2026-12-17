/**
 * Lokale Testkonten für Entwicklung und Prüfung (Domain @poker.test, nie echte Adressen).
 *
 *   npm run test-accounts -- create   # legt test-superadmin@ und test-pending@poker.test an
 *   npm run test-accounts -- link     # Einmal-Anmeldelink für test-superadmin@ (nur http://localhost:3010)
 *   npm run test-accounts -- link zweites  # dasselbe für das zweite Testkonto
 *   npm run test-accounts -- delete   # löscht alle Konten mit @poker.test
 *
 * Passwörter landen nur in .test-accounts.local.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import type { Database } from "../lib/database.types";

config({ path: ".env.local", quiet: true });
const db = createClient<Database>(process.env.SUPABASE_URL!, (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_API_KEY)!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const ACCOUNTS = [
  { email: "test-superadmin@poker.test", nickname: "Test-Super", role: "superadmin", status: "active" },
  { email: "test-pending@poker.test", nickname: "Test-Wartend", role: "user", status: "pending" },
] as const;

async function create() {
  const lines: string[] = [];
  for (const a of ACCOUNTS) {
    const password = `${randomBytes(12).toString("base64url")}-Aa1!`;
    const { data, error } = await db.auth.admin.createUser({
      email: a.email,
      password,
      email_confirm: true,
      user_metadata: { nickname: a.nickname },
    });
    if (error || !data.user) throw new Error(`${a.email}: ${error?.message}`);
    await db.from("profiles").update({ role: a.role, status: a.status }).eq("id", data.user.id);
    lines.push(`${a.email} ${password}`);
  }
  writeFileSync(".test-accounts.local", lines.join("\n") + "\n", { mode: 0o600 });
  console.log(`${ACCOUNTS.length} Testkonten angelegt, Zugangsdaten in .test-accounts.local`);
}

async function remove() {
  const { data } = await db.from("profiles").select("id, email").like("email", "%@poker.test");
  for (const p of data ?? []) await db.auth.admin.deleteUser(p.id);
  console.log(`${data?.length ?? 0} Testkonten gelöscht`);
}

/** Einmal-Anmeldelink für den lokalen Browsertest, ohne das Passwort anzufassen. */
async function link() {
  // "link zweites": Link für das zweite Testkonto (z. B. als Timer-Konto testen)
  const account = process.argv.includes("zweites") ? ACCOUNTS[1] : ACCOUNTS[0];
  const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email: account.email });
  if (error) throw new Error(error.message);
  console.log(`http://localhost:3010/auth/callback?token_hash=${data.properties.hashed_token}&type=magiclink&next=/`);
}

(process.argv.includes("delete") ? remove() : process.argv.includes("link") ? link() : create()).catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
