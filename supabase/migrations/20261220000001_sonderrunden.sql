-- Sonderrunden: kleines Finale und Damenrunde (Altdaten aus der Jahresübersicht, später auch neue).
-- Nummern je Zyklus: 1 bis 12 reguläre Spieltage, 13 Finale, 14 kleines Finale, 15 Damenrunde.
alter type public.game_day_kind add value if not exists 'small_final';
alter type public.game_day_kind add value if not exists 'ladies';

alter table public.game_days drop constraint if exists game_days_number_check;
alter table public.game_days add constraint game_days_number_check check (number between 1 and 15);

-- Ranglisten-Reiter (finals, small_finals, ladies), die Admins für Benutzer ausblenden.
alter table public.app_settings add column if not exists rankings_hidden text[] not null default '{}';
