-- Phase 2: Zyklen, Spieltage, Ergebnisse, Schreibweisen und Ranglisten

create type public.cycle_status as enum ('planned', 'running', 'closed');
create type public.game_day_kind as enum ('regular', 'final');
create type public.result_source as enum ('list', 'ranking', 'live');

-- Zyklus (Spielzeit mit 12 Spieltagen)
create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  number int not null unique check (number > 0),
  label text not null check (char_length(label) between 1 and 40),
  status public.cycle_status not null default 'planned',
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Höchstens ein laufender Zyklus
create unique index cycles_one_running on public.cycles (status) where status = 'running';

-- Spieltag
create table public.game_days (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  number int not null check (number between 1 and 13),
  kind public.game_day_kind not null default 'regular',
  played_on date,
  participants int check (participants >= 0),
  wildcard boolean,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cycle_id, number)
);
create index game_days_played_on_idx on public.game_days (played_on);

-- Ergebnis eines Spielers an einem Spieltag (auch ohne Punkte = Teilnahme)
create table public.results (
  id uuid primary key default gen_random_uuid(),
  game_day_id uuid not null references public.game_days (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete restrict,
  place int check (place > 0),
  points int not null default 0 check (points >= 0),
  rebuys int not null default 0 check (rebuys between 0 and 10),
  lucky_loser boolean not null default false,
  source public.result_source not null default 'live',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_day_id, player_id)
);
create index results_player_idx on public.results (player_id);

-- Schreibweisen aus den Listen (für Zuordnung und Nachvollziehbarkeit)
create table public.player_aliases (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null references public.players (id) on delete cascade,
  alias text not null check (char_length(alias) between 1 and 80),
  occurrences int not null default 0
);
create unique index player_aliases_alias_unique on public.player_aliases (player_id, lower(alias));

create trigger cycles_touch before update on public.cycles for each row execute function private.touch_updated_at();
create trigger game_days_touch before update on public.game_days for each row execute function private.touch_updated_at();
create trigger results_touch before update on public.results for each row execute function private.touch_updated_at();

-- RLS: freigegebene Mitglieder lesen; geschrieben wird nur serverseitig (Secret Key nach Rechteprüfung)
alter table public.cycles enable row level security;
alter table public.game_days enable row level security;
alter table public.results enable row level security;
alter table public.player_aliases enable row level security;

create policy cycles_select on public.cycles for select to authenticated using ((select private.is_member()));
create policy game_days_select on public.game_days for select to authenticated using ((select private.is_member()));
create policy results_select on public.results for select to authenticated using ((select private.is_member()));
create policy player_aliases_select on public.player_aliases for select to authenticated using ((select private.is_admin()));

revoke all on public.cycles, public.game_days, public.results, public.player_aliases from anon;
revoke insert, update, delete on public.cycles, public.game_days, public.results, public.player_aliases from authenticated;

-- Spieler ändern ab jetzt ebenfalls nur serverseitig (Admin-Seite mit Protokoll)
drop policy players_insert on public.players;
drop policy players_update on public.players;
drop policy players_delete on public.players;
revoke insert, update, delete on public.players from authenticated;

-- Rangliste: Punkte, bei Gleichstand Final Tables (= Spieltage mit Punkten), sonst gleicher Platz.
-- p_cycle_id null = Allzeit; p_until = nur Spieltage bis einschließlich dieses Datums (für den Trend).
-- Finale-Spieltage zählen nie mit. Läuft mit den Rechten des Aufrufers (RLS greift).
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
      and (p_until is null or g.played_on <= p_until)
    group by r.player_id
  )
  select a.player_id, p.nickname, a.points, a.final_tables, a.wins, a.seconds, a.thirds, a.games,
         rank() over (order by a.points desc, a.final_tables desc) as rank
  from agg a
  join public.players p on p.id = a.player_id
  where a.points > 0 or p_cycle_id is not null
  order by rank, p.nickname
$$;

revoke execute on function public.standings(uuid, date) from public, anon;
grant execute on function public.standings(uuid, date) to authenticated;

comment on function public.standings(uuid, date) is
  'Rangliste nach Punkten, Gleichstand nach Final Tables. Zyklus oder Allzeit (null), optional Stichtag.';
