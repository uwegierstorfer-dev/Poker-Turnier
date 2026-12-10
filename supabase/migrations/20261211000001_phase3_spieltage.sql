-- Phase 3: Spieltage live (Anmeldung, Check-in, Tische, Ausscheiden, Wildcard, Kasse) und TopTen-Finale

create type public.game_day_status as enum ('planned', 'live', 'closed');
create type public.registration_status as enum ('invited', 'in', 'out');

-- Bestehende (importierte) Spieltage sind abgeschlossen; neue starten als geplant.
alter table public.game_days
  add column status public.game_day_status not null default 'closed',
  add column starts_at time,
  add column buy_in int not null default 20 check (buy_in >= 0),
  add column final_fee int not null default 5 check (final_fee >= 0),
  add column rebuy_fee int not null default 20 check (rebuy_fee >= 0),
  add column wildcard_fee int not null default 10 check (wildcard_fee >= 0);
alter table public.game_days alter column status set default 'planned';
create index game_days_status_idx on public.game_days (status) where status <> 'closed';

-- Vorab-Anmeldung (Spieltag) bzw. Einladung/Zusage (Finale)
create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  game_day_id uuid not null references public.game_days (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status public.registration_status not null,
  rank int check (rank > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_day_id, player_id)
);
create index registrations_player_idx on public.registrations (player_id);

-- Teilnahme am Abend: Tisch, bezahlt, Nachkäufe, Ausscheide-Reihenfolge, Wildcard
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  game_day_id uuid not null references public.game_days (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete restrict,
  table_no int check (table_no between 1 and 9),
  seat_no int check (seat_no between 1 and 12),
  paid boolean not null default false,
  rebuys int not null default 0 check (rebuys between 0 and 10),
  out_seq int check (out_seq > 0),
  ll_played boolean not null default false,
  ll_winner boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (game_day_id, player_id),
  unique (game_day_id, out_seq)
);
create index entries_player_idx on public.entries (player_id);
create unique index entries_one_ll_winner on public.entries (game_day_id) where ll_winner;

create trigger registrations_touch before update on public.registrations for each row execute function private.touch_updated_at();
create trigger entries_touch before update on public.entries for each row execute function private.touch_updated_at();

-- RLS: Mitglieder lesen, geschrieben wird nur serverseitig
alter table public.registrations enable row level security;
alter table public.entries enable row level security;
create policy registrations_select on public.registrations for select to authenticated using ((select private.is_member()));
create policy entries_select on public.entries for select to authenticated using ((select private.is_member()));
revoke all on public.registrations, public.entries from anon;
revoke insert, update, delete on public.registrations, public.entries from authenticated;

-- Spieler zusammenführen: jetzt auch Anmeldungen und Teilnahmen am Abend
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

  select string_agg(distinct c.label || ' #' || g.number, ', ') into v_conflicts
  from (
    select game_day_id from public.results where player_id = p_source
    intersect
    select game_day_id from public.results where player_id = p_target
    union
    select game_day_id from public.entries where player_id = p_source
    intersect
    select game_day_id from public.entries where player_id = p_target
  ) d
  join public.game_days g on g.id = d.game_day_id
  join public.cycles c on c.id = g.cycle_id;
  if v_conflicts is not null then
    raise exception 'conflict:%', v_conflicts;
  end if;

  if exists (select 1 from public.profiles where player_id = p_source)
     and exists (select 1 from public.profiles where player_id = p_target) then
    raise exception 'account_conflict';
  end if;

  update public.results set player_id = p_target where player_id = p_source;
  update public.entries set player_id = p_target where player_id = p_source;
  -- Anmeldungen: die des Ziels haben Vorrang
  delete from public.registrations s
  where s.player_id = p_source
    and exists (select 1 from public.registrations t where t.player_id = p_target and t.game_day_id = s.game_day_id);
  update public.registrations set player_id = p_target where player_id = p_source;
  update public.profiles set player_id = p_target where player_id = p_source;
  update public.invitations set player_id = p_target where player_id = p_source;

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
