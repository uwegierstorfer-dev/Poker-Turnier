@AGENTS.md

# Poker-Turnier-App – Projektnotizen für Claude

Verwaltung und Auswertung der Pokerturniere (Zyklen à 12 Spieltage, TopTen-Finale, Top25/Allzeit-Top50, Timer).
Ziel: https://poker.gigges.cloud. Stack und Eigenheiten wie beim AboTracker (`../Abo Tracker/CLAUDE.md`).

## Stack und Umgebung

- Next.js 16 (App Router, React 19, TypeScript), Tailwind CSS 4, zod 4; Build mit Webpack (Hostinger)
- Supabase-Projekt `poker-turnier` (Ref `kkooxekntxoquxtuudjx`, Frankfurt, Free-Plan, pausiert nach 7 Tagen ohne Zugriff)
- Node 22 über nvm: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"`
- Dev-Server: `.claude/launch.json` → `poker-dev` (Port 3010; 3000 belegt der AboTracker)

## Befehle

`npm run dev` · `npm run build` · `npm run lint` · `npm run typecheck` · `npm test` (vitest, `lib/**/*.test.ts`) ·
`npm run seed` (erster Super-Admin aus `ADMIN_EMAIL`, Passwort nur in `.admin-credentials.local`).
Vor jedem Commit: lint, typecheck, test, build.

## Wichtige Regeln im Code

- **Texte immer zweisprachig**: `lib/i18n/de.ts` und `en.ts` (Test prüft gleiche Schlüssel). Server: `getDictionary()`,
  Client-Komponenten bekommen `t` als Prop. Sprache aus Cookie `locale`, sonst Browser, sonst Deutsch.
- **Rollen** `user | admin | superadmin`, **Status** `pending | active | blocked`. Regeln in `lib/roles.ts`
  (Admins verwalten nur Benutzer; niemand ändert sich selbst; mindestens ein aktiver Super-Admin).
- **Zugriff**: `requireUser` (auch pending), `requireMember` (nur aktiv), `requireAdmin`, `requireSuperadmin` in `lib/auth.ts`.
- **Secret Key** nur in `lib/supabase/admin.ts` für Admin-Aktionen nach Rechteprüfung. Rolle, Status und Spieler-Verknüpfung
  schreibt nur der Server; Nutzer dürfen per Column-Grant nur first_name, last_name, nickname, phone, locale ändern.
- Registrierung legt immer `pending` an (Trigger `private.handle_new_user`, Metadaten werden nie für Rolle/Status genutzt).
  Einladung (`inviteUserByEmail`) setzt danach serverseitig `active`.
- Passwortregeln `lib/password.ts` (12 Zeichen, Groß- und Kleinbuchstabe, Zahl, Sonderzeichen; Supabase gleich eingestellt) plus HIBP-Prüfung `lib/pwned.ts`.
- SMTP-Passwort für Infomails AES-GCM-verschlüsselt (`lib/crypto.ts`, Schlüssel `SETTINGS_ENCRYPTION_KEY`) in `mail_settings`
  (RLS ohne Policies, nur Secret Key).
- Admin-Änderungen ins Protokoll: `logAudit()` (`lib/audit.ts`), Labels in `t.audit`.
- Öffentliche Adresse für Mail-Links nur über `getSiteUrl()`.

## Datenbank

- Migrationen in `supabase/migrations/`, zusätzlich per Supabase-MCP `apply_migration` anwenden, danach `get_advisors`.
- Neue Tabellen: RLS an; TRUNCATE/REFERENCES/TRIGGER sind für anon/authenticated per Default Privileges entzogen.
- `lib/database.types.ts` nach Schemaänderungen neu erzeugen (gekürzte Fassung, Helper `Tables<>`).

## Mail-Vorlagen in Supabase (Dashboard > Authentication > Emails)

Links nutzen `token_hash`, damit sie auch in einem anderen Browser/Gerät funktionieren:
- Confirm signup: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/freigabe`
- Invite user: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`
- Reset password: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`

## Analyse der Excel-Daten

`Data_Input/` (14 Zyklen 2012 bis 2026, Spielanleitung als .docx). Dubletten-Prüfliste: `Analyse/Spielerliste-Dubletten-Pruefung.xlsx`
(Spalte J = Korrekturen des Nutzers; vor Phase 2 gemeinsam durchgehen).

## Zusammenarbeit

Deutsch; nie Em-Dashes in Texten. Commit, Push, Deploy nur nach Freigabe. Zugangsdaten nie im Chat und nie im Repo
(`.env.local`, `.admin-credentials.local`).
