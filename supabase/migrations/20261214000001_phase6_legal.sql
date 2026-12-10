-- Phase 6: Betreiberangaben für Impressum und Datenschutzerklärung (öffentlich lesbar, schreiben nur der Server).
alter table public.app_settings
  add column operator_name text,
  add column operator_street text,
  add column operator_city text,
  add column operator_email text,
  add column operator_phone text;
