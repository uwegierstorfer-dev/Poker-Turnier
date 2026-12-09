-- TRUNCATE umgeht RLS; REFERENCES/TRIGGER braucht die App nicht. Für alle Tabellen in public entziehen,
-- auch für künftige Tabellen (Default Privileges des Migrationsnutzers).
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from anon, authenticated;
comment on table public.mail_settings is 'Bewusst ohne Policies: nur der Server mit Secret Key liest und schreibt (SMTP-Passwort verschlüsselt).';
