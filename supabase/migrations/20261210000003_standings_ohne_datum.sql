-- Rangliste mit Stichtag: Spieltage ohne Datum (Altdaten) zählen immer mit, sonst fehlen sie im Vergleichsstand.
create or replace function public.standings(p_cycle_id uuid default null, p_until date default null)
returns table (
  player_id uuid,
  nickname text,
  points bigint,
  final_tables bigint,
  wins bigint,
  seconds bigint,
  thirds bigint,
  games bigint,
  rank bigint
)
language sql stable security invoker set search_path = '' as $$
  with agg as (
    select r.player_id,
           sum(r.points) as points,
           count(*) filter (where r.points > 0) as final_tables,
           count(*) filter (where r.place = 1) as wins,
           count(*) filter (where r.place = 2) as seconds,
           count(*) filter (where r.place = 3) as thirds,
           count(*) as games
    from public.results r
    join public.game_days g on g.id = r.game_day_id
    where g.kind = 'regular'
      and (p_cycle_id is null or g.cycle_id = p_cycle_id)
      and (p_until is null or g.played_on is null or g.played_on <= p_until)
    group by r.player_id
  )
  select a.player_id, p.nickname, a.points, a.final_tables, a.wins, a.seconds, a.thirds, a.games,
         rank() over (order by a.points desc, a.final_tables desc) as rank
  from agg a
  join public.players p on p.id = a.player_id
  where a.points > 0 or p_cycle_id is not null
  order by rank, p.nickname
$$;

