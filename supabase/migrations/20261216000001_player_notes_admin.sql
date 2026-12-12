-- Spieler-Notizen sind interne Admin-Notizen. Bisher durfte jedes aktive Mitglied die ganze Tabelle lesen
-- (RLS filtert Zeilen, nicht Spalten). Jetzt Lesen per Spaltenrecht ohne notes; Admins lesen Notizen nur
-- serverseitig mit dem Secret Key. Neue Spalten in players müssen hier ausdrücklich freigegeben werden.
revoke select on public.players from authenticated;
grant select (id, nickname, first_name, last_name, is_active, created_at, updated_at, stats_public)
  on public.players to authenticated;
