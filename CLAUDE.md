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
`npm run seed` (erster Super-Admin aus `ADMIN_EMAIL`, Passwort nur in `.admin-credentials.local`) ·
`npm run import` (Altdaten aus `Analyse/import/phase2.json`, wiederholbar; Datei erzeugt `Analyse/skripte/export_import.py`) ·
`npm run import:sonderrunden` (Finale, kleines Finale, Damenrunde aus der Excel-Jahresübersicht).
Vor jedem Commit: lint, typecheck, test, build.

## Wichtige Regeln im Code

- **Texte immer zweisprachig**: `lib/i18n/de.ts` und `en.ts` (Test prüft gleiche Schlüssel). Server: `getDictionary()`,
  Client-Komponenten bekommen `t` als Prop. Sprache aus Cookie `locale`, sonst Browser, sonst Deutsch.
- **Rollen** `user | timer | director | admin | superadmin`, **Status** `pending | active | blocked`. Regeln in `lib/roles.ts`
  (Admins verwalten nur Benutzer; niemand ändert sich selbst; mindestens ein aktiver Super-Admin).
- **Zugriff**: `requireUser` (auch pending), `requireMember` (nur aktiv), `requireAdmin`, `requireSuperadmin` in `lib/auth.ts`.
- **Secret Key** nur in `lib/supabase/admin.ts` für Admin-Aktionen nach Rechteprüfung. Rolle, Status und Spieler-Verknüpfung
  schreibt nur der Server; Nutzer dürfen per Column-Grant nur first_name, last_name, nickname, phone, locale ändern.
- Registrierung legt immer `pending` an (Trigger `private.handle_new_user`, Metadaten werden nie für Rolle/Status genutzt).
  Einladung (`inviteUserByEmail`) setzt danach serverseitig `active`.
  Freigabe erst nach bestätigter E-Mail: `profiles.email_confirmed_at` (Trigger aus `auth.users`), Regeln `canApprove` und
  `statusAfterUnblock` (`lib/roles.ts`); Zähler, Hinweise und `daily_report` zeigen nur bestätigte Konten.
- **Abgeschlossenes ändern nur Super-Admins**: `canEditDay` (Spieltag oder Zyklus closed), `canChangeDate` (eingetragenes Datum,
  auch bei geplanten Tagen), `cashLock` (Kassenwerte), Zusammenführen von Spielern mit Ergebnissen. Neue Aktionen auf
  Spieltagen immer gegen `canEditDay` prüfen (Durchführung am Abend: `canRunDay`).
- **Zwei-Faktor (TOTP, Supabase MFA)**: Regeln in `lib/mfa.ts` (Tests). Pflicht für Admins: `requireUser` leitet bei
  vorhandenem Faktor und Sitzung aal1 nach `/zwei-faktor`; Admin-Rechte (`isAdmin`) gelten nur mit aal2, ohne Faktor
  `adminNeedsMfa` und `requireAdmin` schickt nach `/profil/zwei-faktor?pflicht=1`. In der DB verlangen `is_admin`/`is_superadmin`
  den Claim `aal = aal2`. Code-Eingabe höchstens 180 s ab Anmeldung (`mfaSecondsLeft`, amr-Zeitstempel), danach Abmeldung. Login und Mail-Links (`/auth/callback`) leiten bei Faktor erst zur Code-Abfrage. Admins können ihre
  2FA nicht selbst entfernen; Super-Admin setzt sie unter Admin > Konten zurück (`resetUserMfa`, Audit). Notfall für den
  letzten Super-Admin: Faktor im Supabase-Dashboard (Authentication > Users) löschen.
- **Admins sind keine Spieler**: Nur Konten mit Rolle `user` dürfen mit einem Spieler verknüpft sein (DB-Check
  `profiles_player_only_user`, Prüfungen in Spieler- und Kontoverwaltung). Wer als Admin mitspielt, hat ein zweites
  Benutzer-Konto mit eigener E-Mail-Adresse und eigenem Login.
- Spieler-Notizen (`players.notes`) sind per Spaltenrecht nur mit Secret Key lesbar; neue Spalten in `players` für
  `authenticated` ausdrücklich freigeben.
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

Deutsche Vorlagen mit Betreffzeilen liegen in `supabase/templates/` (README dort).

Links nutzen `token_hash`, damit sie auch in einem anderen Browser/Gerät funktionieren:
- Confirm signup: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email&next=/freigabe`
- Invite user: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=invite`
- Reset password: `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery`

## Turnierdaten (Phase 2)

- Tabellen `cycles`, `game_days`, `results`, `player_aliases`; lesen dürfen aktive Mitglieder, schreiben nur der Server.
- Ranglisten rechnet `public.standings(p_cycle_id, p_until)`: Punkte, Gleichstand nach Final Tables, sonst gleicher Platz;
  Finale (`kind = 'final'`) zählt nie. Trend = Vergleich mit dem Stand vor dem letzten Spieltag (`lib/standings.ts`).
- Punkteregel für neue Spieltage in `lib/points.ts` (ab 20 Teilnehmern Wildcard: 13/11/9/7/5/4/3/2/1, sonst 12/10/8/6/4/3/2/1).
  Historische Punkte stammen unverändert aus den Excel-Rankings.
- Spieler zusammenführen nur über `public.merge_players` (Transaktion, nur Secret Key).

## Spieltage live und Finale (Phase 3)

- `game_days.status` planned → live → closed (importierte Tage sind closed); Gebühren je Spieltag in `buy_in`, `final_fee`,
  `rebuy_fee`, `wildcard_fee` (20/5/20/10 €, Finale 0). Archiv, Ranglisten-Trend und Startseite zeigen nur `closed`.
- `registrations` (in/out, Finale: invited mit `rank`), `entries` (Tisch, bezahlt, Re-Buys, `out_seq` = Ausscheide-Reihenfolge,
  Lucky Loser). Plätze rechnet `computePlaces` aus `out_seq`; der Wildcard-Gewinner steigt mit gelöschtem `out_seq` wieder ein.
- Regeln in `lib/tournament.ts` (Tischregelung, LL-Berechtigung, Auszahlungen auf 5 €, Platz 1 gleicht aus).
- Datum abgeschlossener Spieltage ändern nur Super-Admins (`updateClosedDate`, Spieltag- und Archivseite), Protokoll `gameday.date`
  mit altem und neuem Datum; der Zeitraum des Zyklus zieht mit (`lib/cycle-range.ts`).
- Abschluss schreibt `results` (source live) und Punkte; Wiederöffnen löscht nur die Live-Ergebnisse dieses Tages.
- Seiten: `/spieltage`, `/spieltage/[id]` (Anmeldung, Live-Stand mit Auto-Refresh 5 s), `/spieltage/[id]/leitung` (Admin, Tablet),
  `/admin/kasse`. Kasse nur für Admins.
- **Kasse** (`lib/cash.ts`, Rechnung `gameDayCash`): Werte je Zyklus in `cycle_cash` (Gebühren, Standard-Ausgaben, % Platz 1 bis 4, `final_payout` = % Finaltopf Platz 1 bis 10);
  ohne Zeile keine Kasse (vor 2023/24). Neuer Zyklus kopiert die Werte des vorherigen. `game_day_cash`: Ausgaben (mindern nur das
  Preisgeld), Finaltopf-Verzicht mit Begründung (Anteil geht ins Preisgeld). Anzeige und Bearbeitung nur unter `/admin/kasse` (alle Spieltage untereinander), nicht auf den Spieltag-Seiten. Lesen nur Admins (RLS, aal2). Die Gebührenspalten in
  `game_days` werden nicht mehr gelesen.
- Browsertest: Testspieler und Test-Spieltage landen in der echten DB, danach wieder löschen (Zyklus-`ends_on` prüfen).

## Timer (Phase 4)

- `timers` (je Spieltag `main` und `ll`, Stufen-Snapshot, `status` idle/running/paused/break, `ends_at` bzw. `remaining_ms`,
  `fast` = 5-Minuten-Stufen) und `blind_templates` (main, ll, final; Editor `/admin/blinds`). Schreiben nur der Server.
- Rechenregeln rein in `lib/timer.ts` (Tests): jedes Gerät rechnet Stufe und Restzeit selbst aus dem Grundzustand plus
  Serverzeit (`public.server_now()`); vor jeder Änderung `normalize`.
- Sync per Supabase Realtime (`timers`, `entries` in der Publication) in `components/timer/realtime-refresh.tsx`,
  Browser-Client `lib/supabase/browser.ts` (URL/Key als Props). CSP `connect-src` erlaubt dafür die Supabase-Adresse (`next.config.ts`).
- Automatik `timerAutomation` (`lib/timers-server.ts`) nach Raus/Rückgängig/Wildcard: 16 übrig → Haupttimer 20 Min. Pause,
  LL-Timer an Wildcard-Abenden; 8 übrig → Haupttimer angehalten, LL-Timer 5-Minuten-Stufen. Je Abend einmal (`auto_*`-Flags).
- Test-Timer `/timer/test` (nur Admins): läuft nur im Browser mit eigener Uhr und Zeitraffer, simuliert „16 übrig“ und
  „8 übrig“, schreibt nichts in die DB.
- Nach einer Pause (Tischwechsel-Pause oder Pausen-Stufe der Struktur) läuft nichts von selbst weiter: `resolve` liefert
  `waiting`, die Steuerung zeigt „▶ Weiter“. Ton-Schalter gilt für alle Timer einer Seite (`components/timer/sound.ts`).
- **Rolle `timer`** (nur Super-Admin vergibt sie): Konto für Geräte im Raum. `requireMember()` leitet Timer-Konten auf
  `/timer`; nur Seiten mit `requireMember({ allowTimer: true })` (Layout, `/timer`, `/tv`) lassen sie zu. Bedienen über
  `requireTimerControl` (Admins mit 2FA, Spielleiter oder Timer-Konto), kein 2FA für Timer-Konten.
- **Rolle `director`** (Spielleiter, nur Super-Admin vergibt sie): sieht alles wie `user`, kein Spieler am Konto, 2FA freiwillig.
  Darf Anmeldungen setzen, Spieltag starten, live erfassen, abschließen, Timer bedienen und anlegen, Test-Timer: `requireDayControl` plus
  `canRunDay` (nur planned/live, Zyklus nicht closed). Termin, Löschen, Finale anlegen und Nachrücker weiter über `requireAdmin` und
  `canEditDay`; Kasse, Exporte und `/admin` bleiben zu (`isAdmin` ist false).
- Seiten: `/timer` (alle Mitglieder, Steuerung Admins, Spielleiter und Timer-Konten), `/tv?ansicht=haupt|ll|beide` (Vollbild ohne Menü, Gruppe `(tv)`),
  Timer zusätzlich in `/spieltage/[id]/leitung`. Töne per Web Audio erst nach Tipp auf „Ton an“.

## Auswertungen und Profile (Phase 5)

- Rechenregeln in `lib/stats.ts` (Tests), Daten seitenweise über `lib/stats-data.ts` (nur reguläre, abgeschlossene Spieltage).
  Altdaten haben nur Plätze mit Punkten; `place = null` heißt „dabei, ohne Punkte“ (Head-to-Head: Platz schlägt keinen Platz).
- `players.stats_public` (Standard true): Spieler schaltet sein Profil unter `/profil` frei oder verborgen (Server-Aktion, Audit).
  Verborgen: Profil, Head-to-Head und Rekordlisten nur für ihn selbst und Admins; Ranglisten/Archiv/Zyklussieger unverändert.
- Auswertungen: Admins blenden Boxen für Benutzer aus (`app_settings.stats_hidden`, Liste `lib/stats-boxes.ts`,
  Admin > Einstellungen); Admins sehen alle Boxen mit Hinweis.
- Sonderrunden `game_days.kind`: `final` (Nr. 13), `small_final` (kleines Finale, Nr. 14), `ladies` („Ladies' Table“, Nr. 15); zählen nie
  für Ranglisten/Statistik. Ranglisten-Reiter Finals zeigt je Zyklus die drei Runden nebeneinander (`lib/special-rounds.ts`,
  `ranglisten/special-rounds.tsx`); Admins blenden Runden für Benutzer aus (`app_settings.rankings_hidden`, Admin > Einstellungen),
  ausgeblendete Runden fehlen dann auch im Archiv und in der Spieltagsliste. Altdaten aus „JahresÜbersicht“: `Analyse/skripte/sonderrunden.py` → `Analyse/import/sonderrunden.json` →
  `npm run import:sonderrunden` (wiederholbar, live erfasste Runden bleiben unberührt; Finale 2019 ist in der Excel leer).
- Seiten `/spieler/[id]`, `/auswertungen`, `/auswertungen/duell`. Excel-Export nur Admins (`/export/...`, `lib/excel.ts`,
  Paket write-excel-file), Druckansicht per `@media print` in `globals.css`.
- **Turnier-Excel** (`/admin/turnier-excel`, nur Super-Admins, POST `/export/turnier-excel`): hochgeladene Mappe wird im Speicher um alle
  fehlenden abgeschlossenen Spieltage ergänzt und zurückgegeben, nichts wird abgelegt. `lib/workbook/`: `sheet.ts` (XML eines Blatts lesen
  und schreiben), `ranking.ts` (Fachlogik, Original-XML bleibt, Paket fflate), `match.ts` (App-Spieler ↔ Excel-Name über `player_aliases`),
  `extend.ts` (Daten). Betroffen sind nur `n-TNL-…` und `Turnier-Ranking`; Zyklus über „(14. Spielzeit)“ in AJ2 = `cycles.number`.
  Gegenprobe: T04 plus Spieltag 5 ergibt T05 (Abweichung nur bei Plätzen, die im Original von Hand vergeben waren).
- Push (Teil B): `push_subscriptions` (je Gerät, nur Server schreibt), Service Worker `public/sw.js`, Schalter im Profil,
  Versand nur Admins unter `/admin/push` (`lib/push.ts`, Paket web-push). Endpoints nur von Browser-Push-Diensten (Allowlist).
  Schlüssel `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` in `.env.local` und hPanel; ohne Schlüssel ist Push ausgeblendet.
  iPhone: Push nur, wenn die App über „Zum Home-Bildschirm“ installiert ist.
- Finale-Einladung: Punkte, Final Tables, weitere Platzierungen (`finalOrder`), Rest-Patt per Los durch den Admin (`cutoffTie`, `lib/final.ts`).

## Rechtstexte und Datenschutzrechte (Phase 6)

- Betreiberangaben (`app_settings.operator_*`) pflegt nur der Super-Admin unter Admin > Einstellungen; Impressum und
  Datenschutz lesen sie von dort (`OperatorAddress`, `operatorComplete`), solange unvollständig mit Entwurfshinweis.
- Datenschutztext als Komponenten `app/(auth)/datenschutz/privacy-de.tsx` (verbindlich) und `privacy-en.tsx`; bei neuen
  Datenverarbeitungen (Dienste, Speicher, Exporte) beide anpassen und `legal.updated` hochsetzen.
- **Datenanträge** (`account_requests`, Regeln `lib/account-requests.ts`): Mitglieder beantragen Datenauskunft und Kontolöschung im
  Profil (Grund freiwillig, DSGVO), Admins entscheiden unter `/admin/antraege` mit Pflicht-Begründung. Freigegebene Auskunft:
  14 Tage Download unter `/export/meine-daten` (Excel); freigegebene Löschung wird sofort ausgeführt, danach leert
  `scrub_deleted_account` Vor-/Nachname beim Spieler und entfernt E-Mail und Namen aus dem Protokoll. Admins nur für Benutzer,
  Super-Admins für alle; eigene Auskunft darf nur ein Super-Admin selbst freigeben, eigene Löschung niemand. Der letzte aktive
  Super-Admin ist nicht löschbar. Servicekonten (`director`, `timer`) können in der App weder Auskunft noch
  Löschung beantragen (`canRequestData`); die DSGVO-Rechte der Person dahinter laufen über den Verantwortlichen. Super-Admins löschen sie direkt auf der
  Kontoseite (`deleteServiceAccount`, Regel `canDeleteAccount`, Protokoll `user.delete_service`). Spieler und Ergebnisse bleiben ohne Kontoverbindung. Zeitstempel in Excel über `berlinTime`.
- Standorte laut Nutzer: Webserver Frankfurt, Backups Frankreich, KVM-VPS Düsseldorf. Geplant: Supabase selbst gehostet auf
  dem VPS. Dann Datenschutz Abschnitte 6 bis 8 (DE und EN) anpassen; Merker als Kommentar in `privacy-de.tsx`.
- Öffentliche Anleitung `/app-installieren` (Fußzeile, Profil).

## Analyse der Excel-Daten

`Data_Input/` (14 Zyklen 2012 bis 2026, Spielanleitung als .docx). Dubletten-Prüfliste: `Analyse/Spielerliste-Dubletten-Pruefung.xlsx`
(Spalte J = Korrekturen des Nutzers; vor Phase 2 gemeinsam durchgehen).

## Zusammenarbeit

Deutsch; nie Em-Dashes in Texten. Commit, Push, Deploy nur nach Freigabe. Zugangsdaten nie im Chat und nie im Repo
(`.env.local`, `.admin-credentials.local`).
