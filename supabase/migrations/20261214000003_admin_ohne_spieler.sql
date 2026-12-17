-- Admin- und Super-Admin-Konten sind reine Verwaltungskonten: nur Konten mit Rolle "user" dürfen mit einem Spieler verknüpft sein.
-- Wer als Admin auch mitspielt, nutzt ein zweites Konto (eigene E-Mail-Adresse, eigener Login) mit Rolle "user".
alter table public.profiles
  add constraint profiles_player_only_user check (player_id is null or role = 'user');
