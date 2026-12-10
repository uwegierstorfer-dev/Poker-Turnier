-- Phase 5: Spieler entscheiden selbst, ob ihr Spielerprofil mit Statistiken für alle sichtbar ist.
-- Geschrieben wird nur serverseitig (Spieler gehören dem Server); Standard sichtbar.
alter table public.players add column stats_public boolean not null default true;
