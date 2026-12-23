-- Nach einer freigegebenen Kontolöschung: Vor- und Nachname beim Spieler leeren, E-Mail-Adresse und Namen aus dem Protokoll
-- entfernen. Spielername, Ergebnisse und Protokolleinträge bleiben. Läuft nur, wenn das Konto schon gelöscht ist.

create or replace function public.scrub_deleted_account(p_user uuid, p_player uuid, p_email text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  pattern text := regexp_replace(p_email, '([\\.+*?^$|(){}\[\]-])', '\\\1', 'g');
begin
  if coalesce(btrim(p_email), '') = '' then
    raise exception 'email missing';
  end if;
  if exists (select 1 from public.profiles where id = p_user) then
    raise exception 'account still exists';
  end if;

  -- Ist der Spieler inzwischen mit einem anderen Konto verknüpft, bleiben dessen Namen stehen.
  update public.players set first_name = null, last_name = null
  where id = p_player and not exists (select 1 from public.profiles where player_id = p_player);

  update public.audit_log
  set details = details #- '{changed,first_name}' #- '{changed,last_name}' #- '{changed,phone}'
  where entity_id in (p_user::text, p_player::text) and jsonb_typeof(details -> 'changed') = 'object';

  -- Nur ganze Werte ersetzen ("adresse"), damit ähnliche Adressen anderer unberührt bleiben.
  update public.audit_log
  set details = regexp_replace(details::text, '"' || pattern || '"', '"[gelöscht]"', 'gi')::jsonb
  where details::text ~* ('"' || pattern || '"');
end;
$$;

revoke execute on function public.scrub_deleted_account(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.scrub_deleted_account(uuid, uuid, text) to service_role;
