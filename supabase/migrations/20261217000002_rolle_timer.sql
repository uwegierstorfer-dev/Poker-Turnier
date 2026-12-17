-- Timer-Konto für Geräte im Raum (iPad, Monitor, TV): sieht und bedient nur den Timer.
-- Die App lässt diese Rolle nur auf /timer und /tv zu; Timer-Befehle laufen serverseitig mit dem Secret Key.
alter type public.user_role add value if not exists 'timer';
