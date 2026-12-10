-- Phase 2: Kennzahlen je Spieler und Zusammenführen von Spielern

-- Teilnahmen und Punkte je Spieler (alle Spieltage ohne Finale), auch Spieler ohne Ergebnisse
create or replace function public.player_totals()
returns table (player_id uuid, games bigint, points bigint, last_played date)
language sql stable security invoker set search_path = '' as $$
  select p.id,
         count(r.id) filter (where g.kind = 'regular'),
         coalesce(sum(r.points) filter (where g.kind = 'regular'), 0),
         max(g.played_on)
  from public.players p
  left join public.results r on r.player_id = p.id
  left join public.game_days g on g.id = r.game_day_id
  group by p.id
$$;
revoke execute on function public.player_totals() from public, anon;
grant execute on function public.player_totals() to authenticated;

-- Spieler zusammenführen: Ergebnisse, Schreibweisen, Konto-Verknüpfung und Einladungen gehen auf das Ziel über,
-- der Quell-Spieler wird gelöscht. Alles in einer Transaktion. Nur der Server (Secret Key) darf das ausführen.
create or replace function public.merge_players(p_source uuid, p_target uuid)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_source_name text;
  v_conflicts text;
begin
  if p_source = p_target then
    raise exception 'same_player';
  end if;
  select nickname into v_source_name from public.players where id = p_source for update;
  if v_source_name is null or not exists (select 1 from public.players where id = p_target) then
    raise exception 'not_found';
  end if;

  select string_agg(c.label || ' #' || g.number, ', ' order by c.number, g.number) into v_conflicts
  from public.results a
  join public.results b on b.game_day_id = a.game_day_id and b.player_id = p_target
  join public.game_days g on g.id = a.game_day_id
  join public.cycles c on c.id = g.cycle_id
  where a.player_id = p_source;
  if v_conflicts is not null then
    raise exception 'conflict:%', v_conflicts;
  end if;

  if exists (select 1 from public.profiles where player_id = p_source)
     and exists (select 1 from public.profiles where player_id = p_target) then
    raise exception 'account_conflict';
  end if;

  update public.results set player_id = p_target where player_id = p_source;
  update public.profiles set player_id = p_target where player_id = p_source;
  update public.invitations set player_id = p_target where player_id = p_source;

  -- Schreibweisen übernehmen (Anzahl zusammenzählen), dazu den bisherigen Namen
  insert into public.player_aliases (player_id, alias, occurrences)
  select p_target, a.alias, a.occurrences from public.player_aliases a where a.player_id = p_source
  on conflict (player_id, lower(alias)) do update set occurrences = public.player_aliases.occurrences + excluded.occurrences;
  insert into public.player_aliases (player_id, alias, occurrences)
  values (p_target, v_source_name, 0)
  on conflict (player_id, lower(alias)) do nothing;

  delete from public.players where id = p_source;
end;
$$;
revoke execute on function public.merge_players(uuid, uuid) from public, anon, authenticated;
grant execute on function public.merge_players(uuid, uuid) to service_role;
