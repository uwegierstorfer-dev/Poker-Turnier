-- Kenntnisnahme der Datenschutzerklärung (Zeitpunkt und Fassung); schreibt nur der Server.
alter table public.profiles
  add column privacy_accepted_at timestamptz,
  add column privacy_version text;
