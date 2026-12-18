#!/usr/bin/env bash
# Spielt die deutschen Mail-Vorlagen aus supabase/templates in das Supabase-Projekt ein
# (Management API, PATCH /v1/projects/<ref>/config/auth).
# Der persönliche Zugangstoken wird verdeckt abgefragt und nirgends gespeichert.
set -euo pipefail

REF="kkooxekntxoquxtuudjx"
DIR="$(cd "$(dirname "$0")/../supabase/templates" && pwd)"

printf "Supabase Access Token (Eingabe bleibt unsichtbar): "
read -rs TOKEN
echo
[ -n "$TOKEN" ] || { echo "Kein Token eingegeben, Abbruch."; exit 1; }

BODY="$(DIR="$DIR" node -e '
const fs = require("fs"), d = process.env.DIR;
const f = (n) => fs.readFileSync(d + "/" + n, "utf8");
process.stdout.write(JSON.stringify({
  mailer_subjects_confirmation: "Bitte bestätige deine E-Mail-Adresse",
  mailer_templates_confirmation_content: f("bestaetigung.html"),
  mailer_subjects_invite: "Einladung zum Poker Club",
  mailer_templates_invite_content: f("einladung.html"),
  mailer_subjects_magic_link: "Dein Anmeldelink für den Poker Club",
  mailer_templates_magic_link_content: f("anmeldelink.html"),
  mailer_subjects_email_change: "Neue E-Mail-Adresse bestätigen",
  mailer_templates_email_change_content: f("email-aendern.html"),
  mailer_subjects_recovery: "Passwort zurücksetzen",
  mailer_templates_recovery_content: f("passwort.html"),
  mailer_subjects_reauthentication: "Dein Bestätigungscode",
  mailer_templates_reauthentication_content: f("reauthentifizierung.html"),
}));
')"

CODE="$(curl -s -o /dev/null -w "%{http_code}" -X PATCH \
  "https://api.supabase.com/v1/projects/$REF/config/auth" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data-binary "$BODY")"
unset TOKEN

if [ "$CODE" = "200" ]; then
  echo "Fertig: alle sechs Vorlagen sind jetzt auf Deutsch."
else
  echo "Fehler: Supabase antwortete mit HTTP $CODE (401 = Token falsch oder abgelaufen)."
  exit 1
fi
