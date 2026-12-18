# Mail-Vorlagen (Deutsch) für Supabase

Einfügen unter Supabase-Dashboard > Projekt `poker-turnier` > Authentication > Emails. Je Vorlage den Betreff
übernehmen und den Inhalt der HTML-Datei in „Message body“ (Quelltext) einfügen.

| Vorlage im Dashboard | Betreff | Datei |
|---|---|---|
| Confirm signup | Bitte bestätige deine E-Mail-Adresse | `bestaetigung.html` |
| Invite user | Einladung zum Poker Club | `einladung.html` |
| Magic Link | Dein Anmeldelink für den Poker Club | `anmeldelink.html` |
| Change Email Address | Neue E-Mail-Adresse bestätigen | `email-aendern.html` |
| Reset Password | Passwort zurücksetzen | `passwort.html` |
| Reauthentication | Dein Bestätigungscode | `reauthentifizierung.html` |

Die Links nutzen `token_hash` (funktionieren auch in einem anderen Browser oder auf einem anderen Gerät).
Absendername unter Authentication > Emails > SMTP Settings „Sender name“, z. B. „Poker Club“.

## Automatisch einspielen

`bash scripts/mail-vorlagen.sh` überträgt alle sechs Vorlagen samt Betreff per Supabase Management API.
Das Skript fragt einen persönlichen Zugangstoken (supabase.com/dashboard/account/tokens) verdeckt ab und speichert ihn nicht.
