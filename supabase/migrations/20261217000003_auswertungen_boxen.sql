-- Auswertungen: Admins blenden einzelne Boxen für Benutzer aus (Admins sehen immer alle, mit Hinweis).
alter table public.app_settings add column if not exists stats_hidden text[] not null default '{}';
