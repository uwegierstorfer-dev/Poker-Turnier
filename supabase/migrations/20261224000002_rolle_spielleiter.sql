-- Spielleiter: führt durch den Abend (Spieltag starten, Live-Erfassung, Abschluss, Timer), sieht sonst alles wie ein Benutzer.
-- Schreibzugriffe laufen serverseitig nach Rechteprüfung (requireDayControl, canRunDay); in der Datenbank liest er wie ein Mitglied.
-- Kein Spieler am Konto: dafür sorgt der bestehende Check profiles_player_only_user (nur Rolle "user").
alter type public.user_role add value if not exists 'director';
